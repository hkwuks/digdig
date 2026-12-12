import { readFileSync } from 'node:fs';
import type { IncomingMessage } from 'node:http';
import https from 'node:https';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { afterEach, expect, it, vi } from 'vitest';
import { parallelSearch } from '../../src/parallel-search.js';

const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const direct = { useProxy: false, proxyUrl: '', timeout: 1000 };
const protocolVersion = '2025-03-26';
const hits = [
    { url: 'https://docs.postgresql.org/backup', title: 'Backups', excerpts: ['one', 'two'], publish_date: '2026-01-02' },
    { url: 'https://postgresql.org.evil.test/spoof', title: 'Spoof', excerpts: ['three'] },
    { url: 'https://forum.postgresql.org/unwanted', title: 'Forum', excerpts: ['four'] },
    { url: 'https://postgresql.org/replication', title: 'Replication', excerpts: ['five'] },
];
const structured = { structuredContent: { results: hits } };
const rpc = (id: number, result: unknown) => JSON.stringify({ jsonrpc: '2.0', id, result });

function mockMcp(toolResponse?: (stream: PassThrough) => void, toolStatus = 200, sse = false) {
    const requests: { options: https.RequestOptions; message?: { method: string; params?: unknown } }[] = [];
    const streams: PassThrough[] = [];
    vi.spyOn(https, 'request').mockImplementation((url, options, callback) => {
        expect(url).toBe('https://mcp.parallel.ai/mcp');
        const outbound = new EventEmitter();
        return Object.assign(outbound, {
            end(body?: string) {
                const message = body ? JSON.parse(body) : undefined;
                requests.push({ options, message });
                const stream = new PassThrough();
                streams.push(stream);
                const statusCode = message?.id === 2 ? toolStatus : message?.id === undefined ? 202 : 200;
                const headers = {
                    'content-type': message?.id === 2 && sse ? 'text/event-stream; charset=utf-8' : 'application/json',
                    ...(message?.id === 1 && { 'mcp-session-id': 'test-session' }),
                };
                queueMicrotask(() => {
                    callback?.(Object.assign(stream, { headers, statusCode }) as unknown as IncomingMessage);
                    if (message?.id === 1) stream.end(rpc(1, { protocolVersion }));
                    else if (message?.id === 2 && toolResponse) toolResponse(stream);
                    else stream.end(message?.id === 2 ? rpc(2, structured) : undefined);
                });
            },
        }) as never;
    });
    return { requests, streams };
}

function expectLifecycle(requests: ReturnType<typeof mockMcp>['requests']) {
    expect(requests.map(({ options, message }) => [options.method, message?.method])).toEqual([
        ['POST', 'initialize'], ['POST', 'notifications/initialized'], ['POST', 'tools/call'], ['DELETE', undefined],
    ]);
    for (const { options } of requests) expect(options.headers).toMatchObject({ 'User-Agent': `digdig/${version}` });
    expect(requests.at(-1)?.options.headers).toMatchObject({
        'Mcp-Session-Id': 'test-session', 'MCP-Protocol-Version': protocolVersion,
    });
}

afterEach(() => vi.restoreAllMocks());

it.each([
    ['PostgreSQL', ['PostgreSQL general overview']],
    ['PostgreSQL backups', ['PostgreSQL backups overview']],
    ['site:postgresql.org', ['general overview site:postgresql.org']],
    ['PostgreSQL site:postgresql.org', ['PostgreSQL overview site:postgresql.org']],
    ['How can I recover PostgreSQL after an accidental table deletion?', ['recover PostgreSQL after accidental table deletion']],
    ['How can I configure PostgreSQL continuous archiving and test point-in-time recovery without affecting production workloads site:postgresql.org -site:forum.postgresql.org',
        ['PostgreSQL continuous archiving site:postgresql.org', 'PostgreSQL point-in-time recovery site:postgresql.org']],
])('preserves intent and sends focused queries for %s', async (query, keywords) => {
    const { requests } = mockMcp();
    const result = await parallelSearch(query, 10, version, direct);
    expect(result.query).toBe(query);
    const params = requests[2].message?.params as { arguments: { search_queries: string[] } };
    expect(params).toMatchObject({
        name: 'web_search',
        arguments: { objective: expect.stringContaining(query.startsWith('site:') ? 'Find web pages' : query.split(' site:')[0]), search_queries: keywords },
    });
    for (const sent of params.arguments.search_queries) {
        expect(sent).toMatch(/^\S+(?: \S+){2,5}$/);
        expect(sent.replace(/ site:\S+$/, '')).not.toMatch(/(?:^| )(?:and|or|but|without|with|for|to|of|the|affecting|configure|test|using)$/i);
    }
    expectLifecycle(requests);
    if (query.includes('-site:')) {
        expect(result.results).toMatchObject([
            { url: hits[0].url, title: 'Backups', content: 'one\n\ntwo', publishedDate: '2026-01-02', engine: 'parallel', rank: 1 },
            { url: hits[3].url, engine: 'parallel', rank: 2 },
        ]);
    }
});

it('reads SSE up to the matching ID and closes a stream that stays open', async () => {
    const { requests, streams } = mockMcp(stream => {
        const result = rpc(2, { content: [{ type: 'text', text: JSON.stringify({ results: hits }) }] });
        stream.write('event: message\r\ndata: {"jsonrpc":"2.0","method":"notifications/progress"}\r\n\r');
        stream.write('\ndata: ' + rpc(123, { results: [] }) + '\n\n');
        stream.write('data: ' + result.slice(0, 16));
        stream.write(result.slice(16) + '\r\n\r\n');
    }, 200, true);

    const result = await parallelSearch('PostgreSQL backup', 1, version, direct);
    expect(result.results).toHaveLength(1);
    expect(result.results[0].url).toBe(hits[0].url);
    expect(streams[2].readableEnded).toBe(false);
    expect(streams[2].destroyed).toBe(true);
    expectLifecycle(requests);
});

it.each([
    ['RPC error', 200, JSON.stringify({ jsonrpc: '2.0', id: 2, error: { code: -32603 } }), 'BAD_RESPONSE'],
    ['HTTP limit', 429, '', 'RATE_LIMITED'],
    ['oversized response', 200, 'x'.repeat(1024 * 1024 + 1), 'BAD_RESPONSE'],
])('cleans up the MCP session after %s', async (_label, status, payload, code) => {
    const { requests } = mockMcp(stream => stream.end(payload), status);
    await expect(parallelSearch('PostgreSQL', 10, version, direct)).rejects.toMatchObject({ code, provider: 'parallel' });
    expectLifecycle(requests);
});
it('uses the configured proxy without retrying directly on failure', async () => {
    const proxyUrl = 'http://proxy.test:3128';
    const request = vi.spyOn(https, 'request').mockImplementation((_url, options) => {
        expect(options.agent).toBeInstanceOf(HttpsProxyAgent);
        const agent = options.agent as HttpsProxyAgent<string>;
        expect(agent.proxy.href).toBe(proxyUrl + '/');
        expect(agent.proxyHeaders).toEqual({ 'User-Agent': `digdig/${version}` });
        const outbound = new EventEmitter();
        return Object.assign(outbound, { end: () => queueMicrotask(() => outbound.emit('error', new Error('ECONNREFUSED'))) }) as never;
    });
    await expect(parallelSearch('PostgreSQL', 10, version, { ...direct, useProxy: true, proxyUrl }))
        .rejects.toMatchObject({ code: 'NETWORK_ERROR', provider: 'parallel' });
    expect(request).toHaveBeenCalledOnce();
});
