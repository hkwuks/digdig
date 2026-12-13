import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const installedFirecrawl = vi.hoisted(() => ({ status: vi.fn().mockResolvedValue('not_installed'), search: vi.fn(), extract: vi.fn() }));
vi.mock('../../src/deep/installed-firecrawl.js', () => ({ installedFirecrawlStatus: installedFirecrawl.status, installedFirecrawlSearch: installedFirecrawl.search, installedFirecrawlExtract: installedFirecrawl.extract }));

const installedTavily = vi.hoisted(() => ({ ready: vi.fn(), status: vi.fn().mockResolvedValue('not_installed'), search: vi.fn(), extract: vi.fn() }));
vi.mock('../../src/deep/installed-tavily.js', () => ({
    installedTavilyReady: installedTavily.ready,
    installedTavilyStatus: installedTavily.status,
    installedTavilySearch: installedTavily.search,
    installedTavilyExtract: installedTavily.extract,
}));

// The router constructs providers internally from the shared config, so the two
// provider modules are mocked to observe which ones actually ran — no API key
// and no network are needed to exercise the routing and merge logic.
const deepseekSearch = vi.fn();
const ollamaSearch = vi.fn();

// The ceiling constants travel with the class: the router reads both from the
// provider module, so a mock that omits one hides the code path under test.
vi.mock('../../src/deepseek-service.js', () => ({
    MAX_RESULTS: 50,
    DeepSeekService: class {
        constructor(readonly opts: { apiKey: string }) {}
        search = deepseekSearch;
    },
}));

vi.mock('../../src/ollama-service.js', () => ({
    MAX_RESULTS: 10,
    OllamaService: class {
        constructor(readonly opts: { apiKey: string }) {}
        search = ollamaSearch;
    },
}));

import { runCli } from '../../src/runCli.js';
import { config } from '../../src/config.js';

const originalConfig = { ...config };

function providerResponse(engine: string, url: string) {
    return {
        query: 'q',
        numberOfResults: 1,
        results: [{ title: engine, url, content: engine, engine, category: 'general' }],
        suggestions: [],
        answers: [],
        corrections: [],
        infoboxes: [],
        unresponsiveEngines: [],
    };
}

function stubSxng() {
    return {
        search: vi.fn().mockResolvedValue(providerResponse('google', 'https://sxng.test')),
    };
}

async function run(args: string[], service: unknown): Promise<any> {
    const output = vi.spyOn(console, 'log').mockImplementation(() => {});
    // The default-command action exits with the search's status code; stub it so
    // a failure case reports through the envelope rather than killing the runner.
    vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    await runCli(args, service as never);
    const last = output.mock.calls.at(-1)![0] as string;
    output.mockRestore();
    return JSON.parse(last);
}

describe('provider routing', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        config.exaApiKey = '';
        config.tavilyApiKey = '';
        config.firecrawlApiKey = '';
        config.jinaApiKey = '';
        config.ollamaApiKey = '';
        config.deepseekApiKey = '';
        config.defaultLimit = 10;
        config.defaultEngine = '';
        config.allowedEngines = [];
        config.baseUrl = 'https://searxng.example';
        deepseekSearch.mockResolvedValue(providerResponse('deepseek', 'https://deepseek.test'));
        ollamaSearch.mockResolvedValue(providerResponse('ollama', 'https://ollama.test'));
    });

    afterEach(() => {
        Object.assign(config, originalConfig);
        vi.restoreAllMocks();
    });

    it('reports all failed providers without exposing raw errors', async () => {
        const { SearchError } = await import('../../src/errors.js');
        config.ollamaApiKey = 'k'; config.deepseekApiKey = 'k';
        ollamaSearch.mockRejectedValue(new SearchError('AUTH_FAILED', 'bad key', 'ollama', 401));
        deepseekSearch.mockRejectedValue(new SearchError('RATE_LIMITED', 'limited', 'deepseek', 429));
        const envelope = await run(['q', '-e', 'ollama,deepseek', '--format', 'json'], stubSxng());
        expect(envelope.status).toBe('error');
        expect(envelope.error.details.providerResults).toEqual(expect.arrayContaining([
            expect.objectContaining({ provider: 'ollama', status: 'error', error: 'AUTH_FAILED' }),
            expect.objectContaining({ provider: 'deepseek', status: 'error', error: 'RATE_LIMITED' }),
        ]));
    });

    it('does not expose an unexpected provider error', async () => {
        config.deepseekApiKey = 'fake-key';
        deepseekSearch.mockRejectedValue(new Error('fake-secret'));
        const envelope = await run(['q', '-e', 'deepseek', '--format', 'json'], stubSxng());
        expect(envelope.error.code).toBe('SEARCH_FAILED');
        expect(JSON.stringify(envelope)).not.toContain('fake-secret');
    });

    it('keeps a successful provider result when another provider fails', async () => {
        const { SearchError } = await import('../../src/errors.js');
        config.ollamaApiKey = 'k';
        config.deepseekApiKey = 'k';
        deepseekSearch.mockRejectedValue(new SearchError('RATE_LIMITED', 'rate limited', 'deepseek', 429));
        const envelope = await run(['q', '-e', 'ollama,deepseek', '--format', 'json'], stubSxng());
        expect(envelope.status).toBe('ok');
        expect(envelope.data.results).toEqual(expect.arrayContaining([expect.objectContaining({ engine: 'ollama' })]));
        expect(envelope.data.providerResults).toEqual(expect.arrayContaining([
            expect.objectContaining({ provider: 'ollama', status: 'ok', returned: 1 }),
            expect.objectContaining({ provider: 'deepseek', status: 'error', error: 'RATE_LIMITED', received: 0, returned: 0 }),
        ]));
    });

    it('uses authenticated Firecrawl CLI without a second API key', async () => {
        config.firecrawlApiKey = '';
        installedFirecrawl.status.mockResolvedValue('authenticated');
        installedFirecrawl.search.mockResolvedValue(providerResponse('firecrawl', 'https://firecrawl.test'));
        try {
            const envelope = await run(['q', '-e', 'firecrawl', '--format', 'json'], stubSxng());
            expect(envelope.status).toBe('ok');
            expect(installedFirecrawl.search).toHaveBeenCalledOnce();
            expect(envelope.data.providerResults[0]).toMatchObject({ provider: 'firecrawl', status: 'ok', returned: 1 });
        } finally { installedFirecrawl.status.mockResolvedValue('not_installed'); }
    });

    it('prefers an authenticated CLI over an available API key', async () => {
        config.firecrawlApiKey = 'fake-key';
        installedFirecrawl.status.mockResolvedValue('authenticated');
        installedFirecrawl.search.mockResolvedValue(providerResponse('firecrawl', 'https://firecrawl.test'));
        const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
        try {
            const envelope = await run(['q', '-e', 'firecrawl', '--format', 'json'], stubSxng());
            expect(envelope.status).toBe('ok');
            expect(installedFirecrawl.search).toHaveBeenCalledOnce();
            expect(fetchMock).not.toHaveBeenCalled();
        } finally { vi.unstubAllGlobals(); installedFirecrawl.status.mockResolvedValue('not_installed'); }
    });

    it('reports the selected provider and results actually returned', async () => {
        config.deepseekApiKey = 'k';
        const envelope = await run(['q', '-e', 'deepseek', '--format', 'json'], stubSxng());
        expect(envelope.data.providerResults).toEqual([{ query: 'q', provider: 'deepseek', status: 'ok', received: 1, returned: 1 }]);
    });

    it('keeps returned and received counts separate after result limits', async () => {
        config.ollamaApiKey = 'k'; config.deepseekApiKey = 'k';
        const envelope = await run(['q', '-e', 'ollama,deepseek', '-l', '1', '--format', 'json'], stubSxng());
        expect(envelope.data.results).toHaveLength(1);
        expect(envelope.data.providerResults.reduce((sum: number, item: any) => sum + item.received, 0)).toBe(2);
        expect(envelope.data.providerResults.reduce((sum: number, item: any) => sum + item.returned, 0)).toBe(1);
    });

    it('reports actual provider results in Markdown too', async () => {
        config.deepseekApiKey = 'k';
        const output = vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        try {
            await runCli(['q', '-e', 'deepseek', '--format', 'md'], stubSxng() as never);
            expect(output.mock.lastCall![0]).toContain('deepseek (q): ok, received 1, returned 1');
        } finally { output.mockRestore(); }
    });

    it('shows the unverified Jina content marker in Markdown', async () => {
        config.jinaApiKey = 'fake-key';
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ data: [{ title: 'Page', url: 'https://example.com', content: 'body' }] })));
        const output = vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        try {
            await runCli(['q', '-e', 'jina', '--format', 'md'], stubSxng() as never);
            expect(output.mock.lastCall![0]).toContain('Content completeness: unverified');
        } finally { output.mockRestore(); vi.unstubAllGlobals(); }
    });

    it('reports a successful search with zero results separately', async () => {
        config.deepseekApiKey = 'k';
        deepseekSearch.mockResolvedValue({ ...providerResponse('deepseek', 'https://deepseek.test'), results: [], numberOfResults: 0 });
        const envelope = await run(['q', '-e', 'deepseek', '--format', 'json'], stubSxng());
        expect(envelope.data.providerResults).toEqual([{ query: 'q', provider: 'deepseek', status: 'ok', received: 0, returned: 0 }]);
    });

    it('lists configuration as unverified without querying external providers', async () => {
        config.exaApiKey = 'fake-key';
        const fetchMock = vi.fn();
        vi.stubGlobal('fetch', fetchMock);
        const output = vi.spyOn(console, 'log').mockImplementation(() => {});
        const previous = process.exitCode;
        try {
            await runCli(['--engines-list'], { getEngines: vi.fn().mockResolvedValue([]) } as never);
            const envelope = JSON.parse(output.mock.lastCall![0]);
            expect(envelope.data.providers).toContainEqual(expect.objectContaining({ provider: 'exa', configured: true, access: 'unverified' }));
            expect(envelope.data.providers).toContainEqual(expect.objectContaining({ provider: 'deepseek', configured: false, access: 'not_configured' }));
            expect(fetchMock).not.toHaveBeenCalled();
        } finally { process.exitCode = previous; vi.unstubAllGlobals(); }
    });

    it('returns Exa highlights and saves them as a discovery pending extraction', async () => {
        const { mkdtempSync, rmSync } = await import('fs');
        const { join } = await import('path');
        const { tmpdir } = await import('os');
        const { getPendingExtractionResults } = await import('../../src/deep/session.js');
        const session = mkdtempSync(join(tmpdir(), 'digdig-exa-'));
        config.exaApiKey = 'test-key';
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ results: [
            { title: 'SQLite', url: 'https://exa.test', highlights: ['Open a database.', 'Prepare a query.'] },
        ] }));
        vi.stubGlobal('fetch', fetchMock);
        const service = stubSxng();
        try {
            const envelope = await run(['q', '-e', 'exa', '--session', session, '--format', 'json'], service);
            expect(envelope.data.providerResults).toMatchObject([{ provider: 'exa', received: 1, returned: 1 }]);
            expect(envelope.data.results[0].content).toContain('Prepare a query.');
            expect(getPendingExtractionResults(session)).toMatchObject([
                { url: 'https://exa.test', excerpt: expect.stringContaining('Open a database.') },
            ]);
            expect(service.search).not.toHaveBeenCalled();
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(fetchMock.mock.calls[0][0]).toBe('https://api.exa.ai/search');
            expect(JSON.parse(fetchMock.mock.calls[0][1].body).contents).toEqual({ highlights: true });
        } finally {
            vi.unstubAllGlobals();
            rmSync(session, { recursive: true, force: true });
        }
    });

    it('saves Jina search bodies as extracted in the existing session', async () => {
        const { mkdtempSync, rmSync } = await import('fs');
        const { join } = await import('path');
        const { tmpdir } = await import('os');
        const { loadSessionResults, getPendingExtractionResults } = await import('../../src/deep/session.js');
        const root = mkdtempSync(join(tmpdir(), 'digdig-jina-search-'));
        const session = join(root, 'session');
        config.jinaApiKey = 'test-key';
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ data: [{ title: 'Jina', url: 'https://example.com/a', content: 'Already fetched body' }] })));
        try {
            const envelope = await run(['q', '-e', 'jina', '--session', session, '--format', 'json'], stubSxng());
            expect(envelope.status).toBe('ok');
            expect(loadSessionResults(session)).toEqual(expect.arrayContaining([expect.objectContaining({ contentType: 'extracted', content: 'Already fetched body', extractor: 'jina' })]));
            expect(getPendingExtractionResults(session)).toHaveLength(0);
        } finally { vi.unstubAllGlobals(); rmSync(root, { recursive: true, force: true }); }
    });

    it('lists configured providers even when SearXNG is unavailable', async () => {
        config.exaApiKey = 'test-key';
        const output = vi.spyOn(console, 'log').mockImplementation(() => {});
        const previous = process.exitCode;
        try {
            await runCli(['--engines-list'], { getEngines: vi.fn().mockRejectedValue(new Error('offline')) } as never);
            const envelope = JSON.parse(output.mock.lastCall![0]);
            expect(envelope.status).toBe('ok');
            expect(envelope.data.sources.local).toContain('exa');
            expect(envelope.data.serverUnavailable).toBe(true);
        } finally { process.exitCode = previous; }
    });

    it('uses an authenticated installed Tavily CLI for a selected search', async () => {
        config.tavilyApiKey = '';
        installedTavily.status.mockResolvedValue('authenticated');
        installedTavily.search.mockResolvedValue(providerResponse('tavily', 'https://tavily.test'));
        const service = stubSxng();
        try {
            const envelope = await run(['q', '-e', 'tavily', '--format', 'json'], service);
            expect(envelope.status).toBe('ok');
            expect(installedTavily.search).toHaveBeenCalledWith('q', 10, {});
            expect(service.search).not.toHaveBeenCalled();
        } finally { installedTavily.status.mockResolvedValue('not_installed'); }
    });

    it('selects the configured default engine when none is explicitly requested', async () => {
        config.defaultEngine = 'google';
        config.allowedEngines = ['google', 'bing'];
        const service = stubSxng();
        await run(['q', '--format', 'json'], service);
        expect(service.search).toHaveBeenCalledWith(expect.objectContaining({ engines: ['google'] }));
    });

    it('uses the allowed engines when there is no default', async () => {
        config.allowedEngines = ['google', 'bing'];
        const service = stubSxng();
        await run(['q', '--format', 'json'], service);
        expect(service.search).toHaveBeenCalledWith(expect.objectContaining({ engines: ['google', 'bing'] }));
    });

    it('rejects a default engine outside the allowlist before searching', async () => {
        config.defaultEngine = 'bing';
        config.allowedEngines = ['google'];
        const service = stubSxng();
        const envelope = await run(['q', '--format', 'json'], service);
        expect(envelope).toMatchObject({ status: 'error', error: { code: 'INVALID_ENGINES' } });
        expect(service.search).not.toHaveBeenCalled();
    });

    it('rejects an explicitly empty engine list instead of bypassing the allowlist', async () => {
        config.allowedEngines = ['google'];
        const service = stubSxng();
        const envelope = await run(['q', '-e', ',,', '--format', 'json'], service);
        expect(envelope).toMatchObject({ status: 'error', error: { code: 'INVALID_ENGINES' } });
        expect(service.search).not.toHaveBeenCalled();
    });

    it('lets an allowed explicit engine override the default', async () => {
        config.defaultEngine = 'google';
        config.allowedEngines = ['google', 'bing'];
        const service = stubSxng();
        await run(['q', '-e', 'bing', '--format', 'json'], service);
        expect(service.search).toHaveBeenCalledWith(expect.objectContaining({ engines: ['bing'] }));
    });

    it('routes a configured default external provider without SearXNG', async () => {
        config.defaultEngine = 'deepseek';
        config.allowedEngines = ['deepseek'];
        config.deepseekApiKey = 'k';
        config.baseUrl = '';
        const service = stubSxng();
        await run(['q', '--format', 'json'], service);
        expect(deepseekSearch).toHaveBeenCalledTimes(1);
        expect(service.search).not.toHaveBeenCalled();
    });

    it('rejects a default provider without a key before creating a session', async () => {
        const { existsSync, mkdtempSync, rmSync } = await import('fs');
        const { join } = await import('path');
        const { tmpdir } = await import('os');
        const root = mkdtempSync(join(tmpdir(), 'digdig-default-provider-'));
        const session = join(root, 'session');
        config.defaultEngine = 'deepseek';
        const service = stubSxng();
        try {
            const envelope = await run(['q', '--session', session, '--format', 'json'], service);
            expect(envelope).toMatchObject({ status: 'error', error: { code: 'PROVIDER_NOT_CONFIGURED' } });
            expect(service.search).not.toHaveBeenCalled();
            expect(existsSync(session)).toBe(false);
        } finally { rmSync(root, { recursive: true, force: true }); }
    });

    it('keeps the backend default when neither engine setting is configured', async () => {
        const service = stubSxng();
        await run(['q', '--format', 'json'], service);
        expect(service.search).toHaveBeenCalledWith(expect.objectContaining({ engines: [] }));
    });

    it('routes an allowed mixed provider list to each backend', async () => {
        config.allowedEngines = ['google', 'deepseek'];
        config.deepseekApiKey = 'k';
        const service = stubSxng();
        const envelope = await run(['q', '--format', 'json'], service);
        expect(envelope.status).toBe('ok');
        expect(deepseekSearch).toHaveBeenCalledTimes(1);
        expect(service.search).toHaveBeenCalledWith(expect.objectContaining({ engines: ['google'] }));
    });

    it('errors instead of silently falling back when a selected provider has no key', async () => {
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'deepseek', '--format', 'json'], service);

        expect(envelope.status).toBe('error');
        expect(envelope.error.code).toBe('PROVIDER_NOT_CONFIGURED');
        expect(envelope.error.message).toContain('deepseek');
        expect(envelope.hint).toContain('deepseekApiKey');
        expect(envelope.hint).toContain('dg results-add');
        expect(service.search).not.toHaveBeenCalled();
        expect(deepseekSearch).not.toHaveBeenCalled();
    });

    it('does not touch a provider that was not selected, even with a key present', async () => {
        config.deepseekApiKey = 'k';
        const service = stubSxng();

        await run(['q', '-e', 'google', '--format', 'json'], service);

        expect(service.search).toHaveBeenCalledTimes(1);
        expect(deepseekSearch).not.toHaveBeenCalled();
    });

    it('routes -e deepseek to the provider alone, without also querying SearXNG', async () => {
        config.deepseekApiKey = 'k';
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'deepseek', '--format', 'json'], service);

        expect(deepseekSearch).toHaveBeenCalledWith({ query: 'q', limit: 10 });
        expect(service.search).not.toHaveBeenCalled();
        expect(envelope.data.results).toHaveLength(1);
        expect(envelope.data.results[0].engine).toBe('deepseek');
    });

    it('ranks merged provider and SearXNG results by fusion score, not by provider block', async () => {
        // AC5: the old merge flatMapped [providerResults, sxngResponse], so output
        // order was structural. Returning two provider hits against one SearXNG
        // hit makes block order and fusion order disagree, which the old code
        // could not distinguish and this test can.
        config.deepseekApiKey = 'k';
        deepseekSearch.mockResolvedValue({
            query: 'q',
            numberOfResults: 2,
            results: [
                { title: 'deepseek-a', url: 'https://provider-a.test', content: 'a', engine: 'deepseek', category: 'general' },
                { title: 'deepseek-b', url: 'https://provider-b.test', content: 'b', engine: 'deepseek', category: 'general' },
            ],
            suggestions: [], answers: [], corrections: [], infoboxes: [], unresponsiveEngines: [],
        });
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'deepseek,google', '--format', 'json'], service);

        const scores = envelope.data.results.map((r: any) => r.fusionScore);
        expect(scores.every((s: number) => s > 0)).toBe(true);
        // Descending fusion score, ties broken stably — never provider-block order.
        expect(scores).toEqual([...scores].sort((a: number, b: number) => b - a));
        // The discriminator against the old flatMap: the provider's second result
        // sat at position 2 of its own ranking, SearXNG's only result at position
        // 1 of its own. Block concatenation would put both provider hits first;
        // fusion puts SearXNG's ahead of the provider's second. (The provider's
        // first result and SearXNG's only one tie at 1/61, so their mutual order
        // is not asserted.)
        const order = envelope.data.results.map((r: any) => r.url);
        expect(order.indexOf('https://sxng.test')).toBeLessThan(order.indexOf('https://provider-b.test'));
        expect(order).toContain('https://provider-a.test');
    });

    it('reports filter forwarding separately for a direct API and SearXNG', async () => {
        config.exaApiKey = 'fixture';
        const request = vi.fn().mockImplementation(async () => Response.json({ results: [] }));
        vi.stubGlobal('fetch', request);
        try {
            const service = stubSxng();
            vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-01T12:00:00Z'));
            const args = ['q', '-e', 'exa,google', '--time', 'day', '--lang', 'zh', '--page', '2', '-c', 'news'];
            const requested = { timeRange: 'day', language: 'zh', page: 2, categories: ['news'] };
            const envelope = await run([...args, '--format', 'json'], service);
            expect(envelope.data.filterScope).toEqual({ requested, providers: {
                exa: { forwarded: ['timeRange', 'categories'], notForwarded: ['language', 'page'] },
                searxng: { forwarded: ['timeRange', 'language', 'page', 'categories'], notForwarded: [] },
            } });
            expect(service.search).toHaveBeenCalledWith(expect.objectContaining(requested));
            expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
                query: 'q', numResults: 10, type: 'auto', contents: { highlights: true },
                startPublishedDate: '2026-11-30T12:00:00.000Z', endPublishedDate: '2026-12-01T12:00:00.000Z', category: 'news',
            });
            const output = vi.spyOn(console, 'log').mockImplementation(() => {});
            await runCli([...args, '--format', 'md'], service as never);
            const md = String(output.mock.lastCall![0]);
            expect(md).toContain('searxng forwarded');
            expect(md).toContain('exa forwarded timeRange=day, categories=news.');
            expect(md).toContain('exa did not forward language=zh, page=2.');
            expect(md).toContain('page=2');
        } finally { vi.unstubAllGlobals(); }
    });

    it('omits filter metadata for an ordinary search and reports direct-only pagination', async () => {
        config.deepseekApiKey = 'fixture';
        const service = stubSxng();
        const plain = await run(['q', '-e', 'deepseek', '--format', 'json'], service);
        expect(plain.data).not.toHaveProperty('filterScope');
        const paged = await run(['q', '-e', 'deepseek', '--page', '2', '--format', 'json'], service);
        expect(paged.data.filterScope).toEqual({ requested: { page: 2 }, providers: { deepseek: { forwarded: [], notForwarded: ['page'] } } });
        expect(service.search).not.toHaveBeenCalled();
    });

    it('sends the native Tavily and Jina parameters chosen by the search entry point', async () => {
        config.tavilyApiKey = config.jinaApiKey = 'fixture';
        const request = vi.fn(async (url: string, _init: RequestInit) => Response.json(url.includes('tavily') ? { results: [] } : { data: [] }));
        vi.stubGlobal('fetch', request);
        try {
            const result = await run(['x & y', '-e', 'tavily,jina', '--time', 'month', '--lang', 'zh', '--page', '3', '-c', 'news', '--format', 'json'], stubSxng());
            const tavily = request.mock.calls.find(([url]) => url.includes('tavily'))!;
            expect(JSON.parse(String(tavily[1].body))).toMatchObject({
                time_range: 'month', filter_by_published_date: true, language: 'zh', filter_by_language: true, topic: 'news',
            });
            const jina = new URL(request.mock.calls.find(([url]) => url.includes('jina'))![0]);
            expect(Object.fromEntries(jina.searchParams)).toEqual({ q: 'x & y', num: '10', hl: 'zh', page: '3', type: 'news' });
            expect(result.data.filterScope.providers).toEqual({
                tavily: { forwarded: ['timeRange', 'language', 'categories'], notForwarded: ['page'] },
                jina: { forwarded: ['language', 'page', 'categories'], notForwarded: ['timeRange'] },
            });
        } finally { vi.unstubAllGlobals(); }
    });

    it('preserves Firecrawl news and image result URLs for a multi-source search', async () => {
        config.firecrawlApiKey = 'fixture';
        const request = vi.fn().mockResolvedValue(Response.json({ success: true, data: {
            news: [{ title: 'Story', url: 'https://story.test', snippet: 'news summary' }],
            images: [
                { title: 'Photo', url: 'https://photo.test', imageUrl: 'https://asset.test/img' },
                { title: 'Other photo', url: 'https://other.test', imageUrl: 'https://asset.test/other' },
            ],
        } }));
        vi.stubGlobal('fetch', request);
        try {
            const result = await run(['q', '-e', 'firecrawl', '--time', 'week', '-c', 'news,images', '--page', '2', '--format', 'json'], stubSxng());
            expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({ query: 'q', limit: 10, sources: ['news', 'images'], tbs: 'qdr:w' });
            expect(result.data.results).toEqual(expect.arrayContaining([
                expect.objectContaining({ url: 'https://story.test', content: 'news summary' }),
                expect.objectContaining({ url: 'https://photo.test', imageUrl: 'https://asset.test/img', content: '' }),
                expect.objectContaining({ url: 'https://other.test', imageUrl: 'https://asset.test/other', content: '' }),
            ]));
            expect(result.data.filterScope.providers.firecrawl).toEqual({ forwarded: ['timeRange', 'categories'], notForwarded: ['page'] });
        } finally { vi.unstubAllGlobals(); }
    });

    it('uses the same filters for installed CLI routes and reports a partially supported category selection', async () => {
        installedFirecrawl.status.mockResolvedValue('authenticated');
        installedTavily.status.mockResolvedValue('keyless');
        installedFirecrawl.search.mockResolvedValue(providerResponse('firecrawl', 'https://firecrawl.test'));
        installedTavily.search.mockResolvedValue(providerResponse('tavily', 'https://tavily.test'));
        try {
            const result = await run(['q', '-e', 'tavily,firecrawl', '--time', 'day', '-c', 'news,images', '--format', 'json'], stubSxng());
            expect(installedTavily.search).toHaveBeenCalledWith('q', 10, { time_range: 'day', filter_by_published_date: true });
            expect(installedFirecrawl.search).toHaveBeenCalledWith('q', 10, { tbs: 'qdr:d', sources: ['news', 'images'] });
            expect(result.data.filterScope.providers).toEqual({
                tavily: { forwarded: ['timeRange'], notForwarded: ['categories'] },
                firecrawl: { forwarded: ['timeRange', 'categories'], notForwarded: [] },
            });
        } finally {
            installedFirecrawl.status.mockResolvedValue('not_installed');
            installedTavily.status.mockResolvedValue('not_installed');
        }
    });

    it('does not narrow a category union or claim success for a failed request', async () => {
        config.exaApiKey = 'fixture';
        const request = vi.fn().mockResolvedValue(new Response('', { status: 503 }));
        vi.stubGlobal('fetch', request);
        try {
            const result = await run(['q', '-e', 'exa', '--time', 'year', '-c', 'news,images'], stubSxng());
            expect(JSON.parse(request.mock.calls[0][1].body)).not.toHaveProperty('category');
            expect(result.error.details.filterScope.providers.exa).toEqual({
                forwarded: [], notForwarded: ['categories'], unconfirmed: ['timeRange'],
            });
        } finally { vi.unstubAllGlobals(); }
    });

    it('rejects unknown time ranges before sending a search', async () => {
        const service = stubSxng();
        const result = await run(['q', '--time', 'tomorrow'], service);
        expect(result.error.code).toBe('INVALID_TIME_RANGE');
        expect(service.search).not.toHaveBeenCalled();
    });

    it('merges DeepSeek and SearXNG results when both are selected', async () => {
        config.deepseekApiKey = 'k';
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'deepseek,google', '--format', 'json'], service);

        expect(deepseekSearch).toHaveBeenCalledTimes(1);
        expect(service.search).toHaveBeenCalledTimes(1);
        expect(envelope.data.results.map((r: any) => r.engine)).toEqual(['deepseek', 'google']);
        expect(envelope.data.totalResults).toBe(2);
        // SearXNG owns the envelope metadata when it participates.
        expect(envelope.data.query).toBe('q');
    });

    it('keeps the multi-query path from double-querying SearXNG for a provider-only search', async () => {
        // Regression guard: the old guard `sxngEngines.length > 0 || !useOllama`
        // ran SearXNG even when the selected provider fully covered the request.
        config.deepseekApiKey = 'k';
        const service = stubSxng();

        const envelope = await run(['--queries', 'a,b', '-e', 'deepseek', '--format', 'json'], service);

        expect(deepseekSearch).toHaveBeenCalledTimes(2);
        expect(service.search).not.toHaveBeenCalled();
        expect(envelope.status).toBe('ok');
    });

    it('attributes session origins to the provider that produced each result', async () => {
        const { mkdtempSync } = await import('fs');
        const { join } = await import('path');
        const { tmpdir } = await import('os');
        const { loadSessionResults } = await import('../../src/deep/session.js');
        config.deepseekApiKey = 'k';
        const sessionDir = mkdtempSync(join(tmpdir(), 'sxng-routing-'));

        await run(['q', '-e', 'deepseek,google', '--session', sessionDir, '--format', 'json'], stubSxng());

        const tools = loadSessionResults(sessionDir)
            .flatMap(result => result.origins.map(origin => origin.tool))
            .sort();
        expect(tools).toEqual(['deepseek', 'digdig']);
    });

    it('says so when a requested limit exceeds the provider ceiling', async () => {
        config.ollamaApiKey = 'k';
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'ollama', '-l', '20', '--format', 'json'], service);

        expect(envelope.data.limitNotes).toEqual([{ provider: 'ollama', requested: 20, applied: 10 }]);
    });

    it('omits the note entirely when every provider can honour the limit', async () => {
        config.ollamaApiKey = 'k';
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'ollama', '-l', '5', '--format', 'json'], service);

        // Not an empty array: a request that was honoured in full keeps the
        // exact data shape it had before limitNotes existed.
        expect(envelope.data).not.toHaveProperty('limitNotes');
    });

    it('lists every provider that capped the same request', async () => {
        config.ollamaApiKey = 'k';
        config.deepseekApiKey = 'k';
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'ollama,deepseek', '-l', '80', '--format', 'json'], service);

        expect(envelope.data.limitNotes).toEqual([
            { provider: 'ollama', requested: 80, applied: 10 },
            { provider: 'deepseek', requested: 80, applied: 50 },
        ]);
    });

    it('renders the cap in markdown output too', async () => {
        config.ollamaApiKey = 'k';
        const output = vi.spyOn(console, 'log').mockImplementation(() => {});
        vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
        await runCli(['q', '-e', 'ollama', '-l', '20', '--format', 'md'], stubSxng() as never);
        const text = output.mock.calls.at(-1)![0] as string;
        output.mockRestore();

        expect(text).toContain('Limit capped: ollama (asked for 20, provider caps at 10)');
    });

    it('keeps the configured route and reports the unconfigured route', async () => {
        config.ollamaApiKey = 'k';
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'ollama,deepseek', '--format', 'json'], service);

        expect(envelope.status).toBe('ok');
        expect(envelope.data.providerResults).toEqual(expect.arrayContaining([
            expect.objectContaining({ provider: 'ollama', status: 'ok', returned: 1 }),
            expect.objectContaining({ provider: 'deepseek', status: 'error', error: 'PROVIDER_NOT_CONFIGURED', retryable: false }),
        ]));
        expect(deepseekSearch).not.toHaveBeenCalled();
        expect(service.search).not.toHaveBeenCalled();
    });

    it('keeps the direct route when SearXNG has no configured URL', async () => {
        config.baseUrl = '';
        config.ollamaApiKey = 'k';
        const service = stubSxng();

        const envelope = await run(['q', '-e', 'google,ollama', '--format', 'json'], service);

        expect(envelope.status).toBe('ok');
        expect(envelope.data.providerResults).toEqual(expect.arrayContaining([
            expect.objectContaining({ provider: 'ollama', status: 'ok', returned: 1 }),
            expect.objectContaining({ provider: 'searxng', status: 'error', error: 'CONFIG_MISSING', retryable: false }),
        ]));
        expect(service.search).not.toHaveBeenCalled();
    });

    it('reports all selected routes when none are configured', async () => {
        config.baseUrl = '';
        const service = stubSxng();
        const envelope = await run(['q', '-e', 'google,ollama', '--format', 'json'], service);

        expect(envelope.status).toBe('error');
        expect(envelope.error.details.providerResults).toEqual(expect.arrayContaining([
            expect.objectContaining({ provider: 'ollama', status: 'error', error: 'PROVIDER_NOT_CONFIGURED' }),
            expect.objectContaining({ provider: 'searxng', status: 'error', error: 'CONFIG_MISSING' }),
        ]));
        expect(service.search).not.toHaveBeenCalled();
        expect(ollamaSearch).not.toHaveBeenCalled();
    });

    it('lists each reserved direct engine only through dg', async () => {
        config.ollamaApiKey = 'k';
        const getEngines = vi.fn().mockResolvedValue([
            'google', 'ollama', 'deepseek', 'exa', 'tavily', 'firecrawl', 'jina', 'parallel',
        ]);
        const envelope = await run(['--engines-list'], { getEngines });

        expect(envelope.data.engines).toEqual(['google', 'ollama', 'parallel']);
        expect(envelope.data.sources).toEqual({ server: ['google'], local: ['ollama', 'parallel'] });
    });

    it('stores a same-name engine result under the actual SearXNG route', async () => {
        const { mkdtempSync, rmSync } = await import('node:fs');
        const { tmpdir } = await import('node:os');
        const { join } = await import('node:path');
        const { loadSessionResults } = await import('../../src/deep/session.js');
        const session = mkdtempSync(join(tmpdir(), 'dg-route-origin-'));
        const service = { search: vi.fn().mockResolvedValue(providerResponse('ollama', 'https://sxng.test')) };

        try {
            const envelope = await run(['q', '--session', session, '--format', 'json'], service);
            expect(envelope.data.providerResults[0].provider).toBe('searxng');
            expect(loadSessionResults(session)[0].origins).toMatchObject([{ tool: 'digdig', engine: 'ollama' }]);
        } finally {
            rmSync(session, { recursive: true, force: true });
        }
    });

    it.each([
        ['allowedEngines', null, ['--engines-list']],
        ['allowedEngines', 'google', ['q']],
        ['defaultEngine', ['google'], ['q']],
    ] as const)('reports invalid %s as a JSON configuration error', async (field, value, args) => {
        Object.assign(config, { [field]: value });
        const service = { search: vi.fn(), getEngines: vi.fn().mockResolvedValue(['google']) };
        const envelope = await run([...args], service);

        expect(envelope.error).toMatchObject({ code: 'INVALID_CONFIG', details: { field } });
        expect(service.search).not.toHaveBeenCalled();
        expect(service.getEngines).not.toHaveBeenCalled();
    });
});
