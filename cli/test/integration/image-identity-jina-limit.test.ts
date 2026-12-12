import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { config } from '../../src/config.js';
import { runCli } from '../../src/runCli.js';
import { runExtract } from '../../src/commands/extract.js';
import { ContentExtractor } from '../../src/deep/extractor.js';
import { withSessionWrite } from '../../src/deep/session-store.js';
import { appendSessionResults, approveAndInjectResults, getPendingExtractionResults, initSessionDir, loadSessionGraph, loadSessionResults } from '../../src/deep/session.js';
import { resolveStateRoot } from '../../src/legacy.js';

vi.mock('../../src/deep/installed-tavily.js', () => ({ installedTavilyStatus: async () => 'not_installed' }));
vi.mock('../../src/deep/installed-firecrawl.js', () => ({ installedFirecrawlStatus: async () => 'not_installed' }));
vi.mock('../../src/legacy.js', async importOriginal => {
    const original = await importOriginal<typeof import('../../src/legacy.js')>();
    return { ...original, resolveStateRoot: vi.fn(original.resolveStateRoot) };
});
const original = { ...config };
const originalExit = process.exitCode;
let dir: string;
beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'dg-provider-'));
    Object.assign(config, { firecrawlApiKey: 'fixture', jinaApiKey: 'fixture', allowedEngines: [], defaultLimit: 10 });
    vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(resolveStateRoot).mockReset();
    vi.restoreAllMocks();
    Object.assign(config, original);
    process.exitCode = originalExit;
    rmSync(dir, { recursive: true, force: true });
});
async function search(args: string[]) {
    await runCli(['q', ...args, '-f', 'json'], {} as never);
    return JSON.parse(String(vi.mocked(console.log).mock.lastCall![0])).data;
}

it('keeps each page/image pair through fusion, session reload, extraction and graph approval', async () => {
    const page = 'https://example.test/album';
    const other = 'https://other.test/album';
    const first = { url: page, title: 'First', imageUrl: 'https://assets.test/A.jpg', description: 'Shared caption' };
    const second = { ...first, title: 'Second', imageUrl: 'https://assets.test/a.jpg' };
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ success: true, data: {
        images: [first, second, { ...first }, { ...first, url: other }],
        web: [{ url: page, title: 'Album', description: 'Shared caption' }],
    } })));
    const args = ['-e', 'firecrawl', '-c', 'general,images', '--session', dir];
    const firstSearch = await search(args);
    expect(firstSearch.providerResults[0]).toMatchObject({ received: 5, returned: 4 });
    expect(firstSearch.results.map((r: {url: string; imageUrl?: string}) => [r.url, r.imageUrl])).toEqual([
        [page, undefined], [page, first.imageUrl], [page, second.imageUrl], [other, first.imageUrl],
    ]);
    const ids = loadSessionResults(dir).map(r => r.id);
    expect(new Set(ids).size).toBe(4);
    expect((await search(args)).session.added).toBe(0);
    expect(loadSessionResults(dir).map(r => r.id)).toEqual(ids);

    const extractBatch = vi.fn(async (urls: string[]) => urls.map(url => ({
        url, title: 'Extracted page', content: 'Source text from ' + url, extractedAt: 10, method: 'defuddle',
    })));
    expect(await runExtract({ extractBatch } as never, { session: dir })).toBe(0);
    expect(extractBatch).toHaveBeenCalledWith([page, other]);
    const stored = loadSessionResults(dir);
    expect(stored.every(r => r.contentType === 'extracted')).toBe(true);
    expect(stored.filter(r => r.imageUrl).map(r => r.title)).toEqual(['First', 'Second', 'First']);
    expect(approveAndInjectResults(dir, stored.map(r => ({ id: r.id, revision: r.revision }))).approval.approved).toBe(4);
    const graph = loadSessionGraph(dir);
    for (const r of stored) expect(graph.getNodeAttributes(r.id)).toMatchObject({ url: r.url, ...(r.imageUrl && { imageUrl: r.imageUrl }) });
});

it('imports the two link fields and reuses discovery IDs on repeated imports', async () => {
    const url = 'https://example.test/gallery';
    const images = ['https://assets.test/one', 'https://assets.test/two'];
    const inputs = join(dir, 'agent-inputs');
    mkdirSync(inputs, { recursive: true });
    const path = join(inputs, 'images.json');
    writeFileSync(path, JSON.stringify(images.map(imageUrl => ({ title: 'Art', url, imageUrl }))));
    const args = ['results-add', dir, '--kind', 'search', '--tool', 'firecrawl', '--query', 'art', '--data-file', path];
    await runCli(args, {} as never);
    const rows = loadSessionResults(dir);
    expect(rows.map(r => r.imageUrl)).toEqual(images);
    await runCli(args, {} as never);
    expect(loadSessionResults(dir).map(r => r.id)).toEqual(rows.map(r => r.id));
});

it('keeps earlier image IDs when adding the source page and extracts only pending discoveries', async () => {
    initSessionDir(dir);
    const url = 'https://fixture.test/album';
    const asset = 'https://fixture.test/one.jpg';
    const origins = [{ tool: 'firecrawl', query: 'q' }];
    appendSessionResults(dir, [{ url, title: 'Photo', origins, contentType: 'extracted', content: 'Saved body', extractor: 'test', extractedAt: 2 }]);
    const oldId = loadSessionResults(dir)[0].id;
    // PR #82 stored imageUrl on the discovery but generated its ID from the page alone.
    withSessionWrite(dir, db => db.prepare("UPDATE results SET data=json_set(data, '$.imageUrl', ?) WHERE id=?").run(asset, oldId));
    appendSessionResults(dir, [{ url, imageUrl: asset, title: 'Photo', origins }, { url, title: 'Album', origins }]);
    const loaded = loadSessionResults(dir);
    expect(loaded).toHaveLength(2);
    expect(loaded.find(r => r.imageUrl)?.id).toBe(oldId);
    expect(loaded.find(r => !r.imageUrl)?.id).not.toBe(oldId);
    const extractBatch = vi.fn(async () => [{ url, title: 'Album', content: 'Current page', method: 'test', extractedAt: 3 }]);
    await runExtract({ extractBatch } as never, { session: dir });
    expect(loadSessionResults(dir).map(r => r.content).sort()).toEqual(['Current page', 'Saved body']);
});

it.each([[10, 10], [15, 15], [35, 20]])('uses the configured Jina search limit %i when no flag is passed', async (limit, effective) => {
    config.defaultLimit = limit;
    const request = vi.fn(async (_url: string) => Response.json({ data: [] }));
    vi.stubGlobal('fetch', request);
    await search(['-e', 'jina']);
    expect(request).toHaveBeenCalledTimes(1);
    expect(new URL(request.mock.calls[0][0]).searchParams.get('num')).toBe(String(effective));
});

it.each(['seconds', 'date', 'missing'] as const)('keeps Jina HTTP 429 retryable with Retry-After in %s form', async format => {
    vi.mocked(resolveStateRoot).mockReturnValue(dir);
    const url = 'https://93.184.216.34/article';
    const date = new Date(Date.now() + 60_000).toUTCString();
    const headers = format === 'missing' ? {} : { 'Retry-After': format === 'seconds' ? '60' : date };
    const request = vi.fn(async () => new Response('', { status: 429, headers }));
    vi.stubGlobal('fetch', request);
    initSessionDir(dir);
    appendSessionResults(dir, [{ url, title: 'Article' }]);
    const args = ['extract', '--jina', '--session', dir, '--urls', url];

    for (let attempt = 0; attempt < 2; attempt++) {
        await runCli(args, {} as never);
        expect(process.exitCode).toBe(1);
        const receipt = JSON.parse(String(vi.mocked(console.log).mock.lastCall![0]));
        expect(receipt.error).toMatchObject({ code: 'JINA_RATE_LIMITED', retryable: true });
        if (format === 'date') {
            expect(receipt.error.details.retryAt).toBe(Date.parse(date));
            expect(receipt.error.details.retryAfterMs).toBeGreaterThan(0);
        } else if (format === 'seconds') {
            expect(receipt.error.details.retryAfterMs).toBe(60_000);
        } else {
            expect(receipt.error.details.retryAt).toBeUndefined();
            expect(receipt.error.details.retryAfterMs).toBeUndefined();
        }
    }
    expect(request).toHaveBeenCalledTimes(2);
    expect(loadSessionResults(dir)[0].failureCount).toBeUndefined();
    expect(getPendingExtractionResults(dir).map(result => result.url)).toEqual([url]);
});

const retryReference = Date.UTC(2026, 11, 12, 12);
const retryDate = Date.UTC(2026, 11, 13, 2, 45, 53);
it.each([
    ['IMF-fixdate', 'Sun, 13 Dec 2026 02:45:53 GMT', retryDate],
    ['asctime', 'Sun Dec 13 02:45:53 2026', retryDate],
    ['RFC 850', 'Sunday, 13-Dec-26 02:45:53 GMT', retryDate],
    ['RFC 850 within 50 years', 'Friday, 13-Dec-75 02:45:53 GMT', Date.UTC(2075, 11, 13, 2, 45, 53)],
    ['RFC 850 beyond 50 years', 'Sunday, 13-Dec-76 02:45:53 GMT', retryReference],
])('interprets Retry-After %s in UTC on a non-UTC machine', (_format, header, retryAt) => {
    const url = 'https://93.184.216.34/article';
    const cliUrl = pathToFileURL(resolve('dist/runCli.js')).href;
    const program = `
        import { runCli } from ${JSON.stringify(cliUrl)};
        Date.now = () => ${retryReference};
        if (new Date(Date.now()).getTimezoneOffset() !== -480) throw Error('Expected UTC+8 timezone');
        globalThis.fetch = async () => new Response('', { status: 429, headers: { 'Retry-After': ${JSON.stringify(header)} } });
        await runCli(['extract', '--urls', ${JSON.stringify(url)}, '--jina'], {});
    `;
    writeFileSync(join(dir, 'digdig.config.json'), '{}');
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', program], {
        cwd: dir, env: { ...process.env, TZ: 'Asia/Shanghai' }, encoding: 'utf8', timeout: 10000,
    });
    expect(result.error).toBeUndefined();
    expect(result.status, result.stderr).toBe(1);
    expect(JSON.parse(result.stdout).error).toMatchObject({
        code: 'JINA_RATE_LIMITED',
        details: { retryAt, retryAfterMs: retryAt - retryReference },
    });
}, 15000);

it('stops dispatching Jina batches after 429 and keeps unsent URLs out of failure accounting', async () => {
    vi.mocked(resolveStateRoot).mockReturnValue(dir);
    const urls = Array.from({ length: 12 }, (_, index) => `https://93.184.216.34/article-${index}`);
    initSessionDir(dir);
    appendSessionResults(dir, urls.map(url => ({ url, title: 'Article' })));
    let attempts = 0;
    const request = vi.fn(async (_url: string) => {
        const retryAfter = attempts++ === 0 ? '20' : '60';
        return new Response('', { status: 429, headers: { 'Retry-After': retryAfter } });
    });
    vi.stubGlobal('fetch', request);

    await runCli(['extract', '--jina', '--session', dir, '--urls', urls.join(',')], {} as never);
    expect(request.mock.calls.map(([url]) => url)).toEqual(urls.slice(0, 3).map(url => `https://r.jina.ai/${url}`));
    expect(process.exitCode).toBe(1);
    const { error } = JSON.parse(String(vi.mocked(console.log).mock.lastCall![0]));
    expect(error).toMatchObject({
        code: 'JINA_RATE_LIMITED', retryable: true, details: {
            failed: urls.slice(0, 3),
            deferred: urls.slice(3),
            stats: { total: 12, success: 0, failed: 3, deferred: 9 },
            retryAfterMs: 60_000,
        },
    });
    expect(getPendingExtractionResults(dir).map(result => result.url)).toEqual(urls);
    const stored = loadSessionResults(dir);
    expect(stored.every(result => result.failureCount === undefined)).toBe(true);
    expect(stored.slice(3).every(result => result.lastFailure === undefined)).toBe(true);
});

it('stops only Jina fallback after an unscheduled 429, including a slower page in the same group', async () => {
    vi.mocked(resolveStateRoot).mockReturnValue(dir);
    const urls = ['limited', 'slow', 'local', 'later'].map(page => `https://93.184.216.34/${page}`);
    initSessionDir(dir);
    appendSessionResults(dir, urls.map(url => ({ url, title: 'Article' })));
    const { promise: firstJinaResponse, resolve: releaseSlowPage } = Promise.withResolvers<void>();
    const requests: string[] = [];
    const body = 'Local indexing improves retrieval and speeds up database queries. '.repeat(25);
    vi.stubGlobal('fetch', vi.fn(async (input: string) => {
        const url = String(input);
        requests.push(url);
        if (url === urls[2]) {
            return new Response(`<html><body><article><p>${body}</p></article></body></html>`, {
                headers: { 'content-type': 'text/html' },
            });
        }
        if (url === urls[1]) await firstJinaResponse;
        if (url.startsWith('https://r.jina.ai/')) {
            setImmediate(releaseSlowPage);
            return new Response('', { status: 429 });
        }
        return new Response('', { status: 503 });
    }));

    expect(await runExtract(new ContentExtractor({ jinaApiKey: 'fixture', concurrency: 2 }), { session: dir })).toBe(0);
    expect(requests.filter(url => url.startsWith('https://r.jina.ai/'))).toEqual([`https://r.jina.ai/${urls[0]}`]);
    const { data } = JSON.parse(String(vi.mocked(console.log).mock.lastCall![0]));
    expect(data).toMatchObject({
        extracted: [{ url: urls[2] }],
        failed: [urls[0]],
        deferred: [urls[1], urls[3]],
        stats: { total: 4, success: 1, failed: 1, deferred: 2 },
    });
    expect(data.rateLimit.retryAt).toBeUndefined();
    expect(getPendingExtractionResults(dir).map(result => result.url)).toEqual([urls[0], urls[1], urls[3]]);
    expect(loadSessionResults(dir).filter(result => data.deferred.includes(result.url)).every(result =>
        result.lastFailure === undefined && result.failureCount === undefined)).toBe(true);
});

it.each([[1, 1], [10, 10], [20, 20], [32, 20]])('sends limit %i to Jina in one request capped at %i', async (limit, effective) => {
    const rows = Array.from({ length: 23 }, (_, i) => ({ url: 'https://p.test/' + i, title: 'Page ' + i, content: 'Result number ' + i }));
    const request = vi.fn(async (_url: string) => Response.json({ data: rows }));
    vi.stubGlobal('fetch', request);
    const data = await search(['-e', 'jina', '-l', String(limit)]);
    expect(request).toHaveBeenCalledTimes(1);
    const url = new URL(request.mock.calls[0][0]);
    expect(url.origin).toBe('https://s.jina.ai');
    expect(url.searchParams.get('num')).toBe(String(effective));
    expect(data.returnedResults).toBe(effective);
    if (limit > effective) expect(data.limitNotes).toEqual([{ provider: 'jina', requested: limit, applied: effective }]);
    else expect(data.limitNotes).toBeUndefined();
});
