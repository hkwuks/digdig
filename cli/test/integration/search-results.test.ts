import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import axios from 'axios';
import { config } from '../../src/config.js';
import { SearXNGService } from '../../src/service.js';
import { runCli } from '../../src/runCli.js';

vi.mock('axios');
vi.mock('../../src/deep/installed-tavily.js', () => ({ installedTavilyStatus: async () => 'not_installed' }));
vi.mock('../../src/deep/installed-firecrawl.js', () => ({ installedFirecrawlStatus: async () => 'not_installed' }));

const original = { ...config };
const originalExitCode = process.exitCode;
const get = vi.fn();

beforeEach(() => {
    get.mockReset().mockResolvedValue({ data: { results: [] } });
    vi.mocked(axios.create).mockReturnValue({ get } as never);
    Object.assign(config, { baseUrl: 'https://fixture.invalid', allowedEngines: [], defaultFormat: 'md' });
    vi.spyOn(console, 'log').mockImplementation(() => {});
});
afterEach(() => {
    Object.assign(config, original);
    process.exitCode = originalExitCode;
    vi.restoreAllMocks();
});

function row(id: string) {
    return { title: id, url: 'https://fixture.invalid/' + id, content: 'Evidence for ' + id, engine: 'google' };
}
async function output(args: string[]) {
    await runCli([...args, '-e', 'google'], new SearXNGService());
    return String(vi.mocked(console.log).mock.lastCall![0]);
}
async function json(args: string[]) {
    return JSON.parse(await output([...args, '-f', 'json'])).data;
}

it('counts all rows and stops on the first page when deduplication fills the limit', async () => {
    get.mockResolvedValueOnce({ data: { results: ['A', 'A', 'B', 'C'].map(row) } });
    const data = await json(['q', '-l', '2']);
    expect(data.results.map((r: { title: string }) => r.title)).toEqual(['A', 'B']);
    expect(data.providerResults).toEqual([{ query: 'q', provider: 'searxng', status: 'ok', received: 4, returned: 2 }]);
    expect(get).toHaveBeenCalledTimes(1);
});

it('starts at the requested page, fills through overlapping pages and merges metadata', async () => {
    get.mockResolvedValueOnce({ data: { results: [row('A'), row('A')], answers: [{ answer: '42' }] } })
        .mockResolvedValueOnce({ data: { results: [{ ...row('B'), content: row('A').content }], answers: [{ answer: '42' }] } })
        .mockResolvedValueOnce({ data: { results: [row('C'), row('D')], suggestions: ['other'] } });
    const data = await json(['q', '--page', '3', '-c', 'news', '--lang', 'zh', '--time', 'day', '-l', '2']);
    expect(get.mock.calls.map(([, opts]) => opts.params.pageno)).toEqual(['3', '4', '5']);
    for (const [, opts] of get.mock.calls) expect(opts.params).toMatchObject({ q: 'q', engines: 'google', categories: 'news', language: 'zh', time_range: 'day' });
    expect(data.results.map((r: { title: string }) => r.title)).toEqual(['A', 'C']);
    expect(data.results[0]).not.toHaveProperty('fusionScore');
    expect(data.providerResults[0]).toMatchObject({ received: 5, returned: 2 });
    expect(data.answers).toEqual([{ answer: '42' }]);
    expect(data.suggestions).toContain('other');
});

it('keeps a partial result when the next page is empty or repeats the same URLs', async () => {
    for (const next of [[], [row('B'), row('A')]]) {
        get.mockClear().mockResolvedValueOnce({ data: { results: [row('A'), row('B')] } })
            .mockResolvedValueOnce({ data: { results: next } });
        const data = await json(['q', '-l', '3']);
        expect(get).toHaveBeenCalledTimes(2);
        expect(data.returnedResults).toBe(2);
        expect(data.providerResults[0].received).toBe(2 + next.length);
    }
});

it('retains earlier pages and identifies a failed follow-up page', async () => {
    get.mockResolvedValueOnce({ data: { results: [row('A')] } }).mockRejectedValueOnce(new Error('request failed'));
    const data = await json(['q', '-l', '2']);
    expect(data.results[0].title).toBe('A');
    expect(data.providerResults[0]).toMatchObject({ received: 1, paginationError: { page: 2, code: expect.any(String) } });
});

it('requests and ranks each trimmed query once, preserving case and internal spaces', async () => {
    get.mockImplementation(async (_, { params }) => ({ data: { results: [row(params.q)] } }));
    const reference = await json(['--queries', 'A,B', '-l', '1']);
    get.mockClear();
    const repeated = await json(['--queries', 'A, B', '--queries', ' B ', '-l', '1']);
    expect(get.mock.calls.map(([, opts]) => opts.params.q)).toEqual(['A', 'B']);
    expect(repeated.queries).toEqual(reference.queries);
    expect(repeated.providerResults).toEqual(reference.providerResults);
    expect(repeated.results.map((r: { url: string; fusionScore: number }) => [r.url, r.fusionScore]))
        .toEqual(reference.results.map((r: { url: string; fusionScore: number }) => [r.url, r.fusionScore]));
    get.mockClear();
    await json(['--queries', 'A,a,x y,x  y,A', '-l', '1']);
    expect(get.mock.calls.map(([, opts]) => opts.params.q)).toEqual(['A', 'a', 'x y', 'x  y']);
});

it('shows direct answers before links and reserves the empty message for genuinely empty output', async () => {
    const answers = ['short answer', { answer: 'structured answer' }];
    get.mockResolvedValueOnce({ data: { results: [row('link')], answers } });
    const mixed = await output(['q', '-l', '1']);
    expect(mixed).toContain('short answer');
    expect(mixed).toContain('structured answer');
    expect(mixed.indexOf('structured answer')).toBeLessThan(mixed.indexOf('[link]'));
    get.mockResolvedValueOnce({ data: { results: [], answers } });
    const only = await output(['q']);
    expect(only).toContain('structured answer');
    expect(only).not.toContain('No results found.');
    expect(await output(['q'])).toContain('No results found.');
});
