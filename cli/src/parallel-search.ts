import https from 'node:https';
import type { IncomingMessage } from 'node:http';
import { StringDecoder } from 'node:string_decoder';
import { HttpsProxyAgent } from 'https-proxy-agent';
import type { SearXNGConfig } from './config.js';
import { SearchError, searchErrorFromStatus } from './errors.js';
import type { SearchResponse, SearchResult } from './service.js';

const ENDPOINT = 'https://mcp.parallel.ai/mcp';
const PROTOCOL_VERSION = '2025-03-26';
const MAX_RESPONSE_BYTES = 1024 * 1024;
export const PARALLEL_MAX_RESULTS = 10;

const QUESTION_WORDS = new Set('a an the is are was were do does did of to for in on with what which who when where why how can could would should i me you'.split(' '));
const EDGE_WORD = /^(?:and|or|but|without|with|for|to|of|the|a|an|in|on|at|by|from|as|affect(?:ing)?|configure|test|use|using|find|compare)$/i;
const DOMAIN = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i;

function searchInput(query: string) {
    const include = new Set<string>();
    const exclude = new Set<string>();
    const topic = query.replace(/(^|\s)(-?)site:(\S*)/gi, (_, space: string, negated: string, host: string) => {
        if (!DOMAIN.test(host)) {
            throw new SearchError('BAD_REQUEST', 'Parallel MCP accepts only bare domains in site: and -site: filters', 'parallel');
        }
        (negated ? exclude : include).add(host.toLowerCase());
        return space;
    }).replace(/\s+/g, ' ').trim();

    const terms = (topic.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}._+/#-]*/gu) ?? [])
        .map(term => term.replace(/\.+$/, ''));
    const focused = terms.filter(term => !QUESTION_WORDS.has(term.toLowerCase()));
    const sites = [...include].map(host => `site:${host}`);
    const minimum = sites.length ? 2 : 3;
    const width = minimum + 3;
    const keywords = focused.length >= minimum ? focused : terms;
    const phrases = keywords.length <= width ? [keywords] : keywords.join(' ').split(/ without /i, 1)[0]
        .split(/ (?:and|or|but) /i)
        .map(clause => {
            const words = clause.split(' ');
            while (EDGE_WORD.test(words[0] ?? '')) words.shift();
            return words;
        }).filter(words => words.length > 0);
    const subject = phrases[0]?.[0];

    const queries = [];
    for (let i = 0; i < Math.min(3, Math.max(phrases.length, sites.length)); i++) {
        const phrase = phrases.length ? phrases[i % phrases.length] : [];
        const words = (subject && !phrase.some(word => word.toLowerCase() === subject.toLowerCase())
            ? [subject, ...phrase] : phrase).slice(0, width);
        while (EDGE_WORD.test(words.at(-1) ?? '')) words.pop();
        if (!words.length && !sites.length) continue;
        if (words.length < minimum) words.push(...['general', 'overview'].slice(words.length - minimum));
        if (sites.length) words.push(sites[i % sites.length]);
        queries.push(words.join(' '));
    }
    if (!queries.length) throw new SearchError('BAD_REQUEST', 'Parallel MCP requires a search topic or site: domain', 'parallel');
    const objective = [
        topic ? `Find web sources for this request: ${topic}` : 'Find web pages',
        include.size ? `Include only these domains: ${[...include].join(', ')}.` : '',
        exclude.size ? `Exclude these domains: ${[...exclude].join(', ')}.` : '',
    ].filter(Boolean).join(' ');
    return { objective, search_queries: [...new Set(queries)], include, exclude };
}

function record(value: unknown): Record<string, unknown> | undefined {
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function badResponse(): SearchError {
    return new SearchError('BAD_RESPONSE', 'Parallel MCP returned an invalid response', 'parallel');
}

function parse(text: string): unknown {
    try { return JSON.parse(text); }
    catch { throw badResponse(); }
}

async function rpcReply(stream: IncomingMessage, id: number): Promise<Record<string, unknown>> {
    const isSse = stream.headers['content-type']?.split(';')[0].trim().toLowerCase() === 'text/event-stream';
    const decoder = new StringDecoder('utf8');
    let bytes = 0;
    let pending = '';
    let data: string[] = [];
    let trailingCr = false;
    for await (const chunk of stream) {
        bytes += chunk.length;
        if (bytes > MAX_RESPONSE_BYTES) throw badResponse();
        let text = decoder.write(chunk);
        if (!text) continue;
        if (trailingCr && text.startsWith('\n')) text = text.slice(1);
        trailingCr = text.endsWith('\r');
        pending += text;
        if (!isSse) continue;
        const lines = pending.split(/\r\n|\r|\n/);
        pending = lines.pop() ?? '';
        for (const line of lines) {
            if (line.length === 0 && data.length) {
                const message = record(parse(data.join('\n')));
                data = [];
                if (message?.id === id && message.jsonrpc === '2.0') return message;
            } else if (line === 'data' || line.startsWith('data:')) {
                data.push(line.slice(5).replace(/^ /, ''));
            }
        }
    }
    if (!isSse) {
        const message = record(parse(pending + decoder.end()));
        if (message?.id === id && message.jsonrpc === '2.0') return message;
    }
    throw badResponse();
}

function toolResults(result: Record<string, unknown>): unknown[] {
    if (result.isError === true) {
        throw new SearchError('BAD_RESPONSE', 'Parallel MCP web_search reported an error', 'parallel');
    }
    const structured = record(result.structuredContent);
    if (Array.isArray(structured?.results)) return structured.results;
    const text = Array.isArray(result.content)
        ? result.content.map(record).find(item => item?.type === 'text')?.text
        : undefined;
    const results = typeof text === 'string' ? record(parse(text))?.results : undefined;
    if (!Array.isArray(results)) throw badResponse();
    return results;
}

function onDomain(host: string, domains: Set<string>): boolean {
    return [...domains].some(domain => host === domain || host.endsWith(`.${domain}`));
}

export async function parallelSearch(query: string, limit: number, version: string, config: Pick<SearXNGConfig, 'useProxy' | 'proxyUrl' | 'timeout'>): Promise<SearchResponse> {
    const { objective, search_queries, include, exclude } = searchInput(query);
    const timeout = Math.max(1, Math.min(config.timeout, 30_000));
    const signal = AbortSignal.timeout(timeout);
    const headers: Record<string, string> = {
        'User-Agent': `digdig/${version}`,
        Accept: 'application/json, text/event-stream',
    };
    let agent: HttpsProxyAgent<string> | undefined;
    let session: string | undefined;

    function request(method: 'POST' | 'DELETE', signal: AbortSignal, body?: string): Promise<IncomingMessage> {
        return new Promise((resolve, reject) => {
            const request = https.request(ENDPOINT, {
                method, signal, agent,
                headers: body ? { ...headers, 'Content-Type': 'application/json' } : headers,
            }, resolve);
            request.once('error', reject);
            request.end(body);
        });
    }

    async function post(method: string, params?: object, id?: number) {
        const stream = await request('POST', signal, JSON.stringify({ jsonrpc: '2.0', id, method, params }));
        try {
            if (method === 'initialize') {
                const id = stream.headers['mcp-session-id'];
                if (typeof id === 'string' && id) headers['Mcp-Session-Id'] = session = id;
            }
            const status = stream.statusCode ?? 500;
            if (status < 200 || status >= 300) {
                throw searchErrorFromStatus('parallel', status, `Parallel MCP ${method} failed: HTTP ${status}`);
            }
            if (id === undefined) return;
            const message = await rpcReply(stream, id);
            const result = record(message.result);
            if (message.error !== undefined || !result) throw badResponse();
            return result;
        } finally {
            stream.destroy();
        }
    }

    try {
        if (config.useProxy) agent = new HttpsProxyAgent(config.proxyUrl, { headers: { 'User-Agent': headers['User-Agent'] } });
        const initialized = await post('initialize', {
            protocolVersion: PROTOCOL_VERSION,
            capabilities: {},
            clientInfo: { name: 'digdig', version },
        }, 1);
        if (initialized?.protocolVersion !== PROTOCOL_VERSION) throw badResponse();
        headers['MCP-Protocol-Version'] = PROTOCOL_VERSION;
        await post('notifications/initialized');
        const result = await post('tools/call', { name: 'web_search', arguments: { objective, search_queries } }, 2);
        const retrievedAt = Date.now();
        const results: SearchResult[] = [];
        for (const raw of toolResults(result ?? {})) {
            const item = record(raw);
            if (!item || typeof item.url !== 'string') continue;
            let url: URL;
            try { url = new URL(item.url); }
            catch { continue; }
            const host = url.hostname.replace(/\.$/, '');
            if ((url.protocol !== 'http:' && url.protocol !== 'https:')
                || (include.size && !onDomain(host, include)) || onDomain(host, exclude)) continue;
            results.push({
                url: item.url,
                title: typeof item.title === 'string' ? item.title : '',
                content: Array.isArray(item.excerpts) ? item.excerpts.filter(value => typeof value === 'string').join('\n\n') : '',
                ...(typeof item.publish_date === 'string' ? { publishedDate: item.publish_date } : {}),
                engine: 'parallel', category: 'general', rank: results.length + 1, retrievedAt,
            });
            if (results.length >= Math.min(limit, PARALLEL_MAX_RESULTS)) break;
        }
        return { query, numberOfResults: results.length, results, suggestions: [], answers: [], corrections: [], infoboxes: [], unresponsiveEngines: [] };
    } catch (error) {
        if (error instanceof SearchError) throw error;
        throw new SearchError('NETWORK_ERROR', 'Parallel MCP could not connect or timed out', 'parallel');
    } finally {
        if (session) {
            headers['MCP-Protocol-Version'] = PROTOCOL_VERSION;
            try { (await request('DELETE', AbortSignal.timeout(Math.min(timeout, 2_000)))).destroy(); }
            catch { /* Cleanup must not hide the search outcome. */ }
        }
        agent?.destroy();
    }
}
