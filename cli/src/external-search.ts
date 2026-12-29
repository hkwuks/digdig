import { SearchError, searchErrorFromStatus } from './errors.js';
import type { NativeParams } from './search-filters.js';
import { firecrawlResults } from './firecrawl-results.js';
import type { SearchResponse, SearchResult } from './service.js';

type Provider = 'exa' | 'tavily' | 'firecrawl' | 'jina' | 'keenable';
const endpoints: Record<Provider, string> = {
    exa: 'https://api.exa.ai/search', tavily: 'https://api.tavily.com/search', firecrawl: 'https://api.firecrawl.dev/v2/search', jina: 'https://s.jina.ai/', keenable: 'https://api.keenable.ai/v1/search',
};
export const searchLimits: Record<Provider, number> = { exa: 100, tavily: 20, firecrawl: 100, jina: 20, keenable: 50 };

function searchContent(provider: Provider, item: Record<string, unknown>): string {
    if (provider === 'exa') {
        return Array.isArray(item.highlights)
            ? item.highlights.filter(passage => typeof passage === 'string').join('\n\n')
            : '';
    }
    const content = provider === 'keenable' ? item.snippet : item.content;
    return typeof content === 'string' ? content : '';
}

export async function externalSearch(provider: Provider, apiKey: string, query: string, limit: number, params: NativeParams = {}): Promise<SearchResponse> {
    const count = Math.min(limit, searchLimits[provider]);
    const body = provider === 'exa' ? { query, numResults: count, type: 'auto', contents: { highlights: true } }
        : provider === 'tavily' ? { query, max_results: count, search_depth: 'basic' }
        : provider === 'keenable' ? { query, max_results: count }
        : { query, limit: count };
    const url = new URL(endpoints[provider]);
    if (provider === 'jina') {
        url.searchParams.set('q', query);
        url.searchParams.set('num', String(count));
        for (const [name, value] of Object.entries(params)) url.searchParams.set(name, String(value));
    }
    let response: Response;
    try {
        response = await fetch(url.toString(), {
            method: provider === 'jina' ? 'GET' : 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(provider === 'exa' ? { 'x-api-key': apiKey } : provider === 'keenable' ? { 'X-API-Key': apiKey } : { Authorization: `Bearer ${apiKey}` }) },
            ...(provider === 'jina' ? {} : { body: JSON.stringify({ ...body, ...params }) }), signal: AbortSignal.timeout(15000),
        });
    } catch {
        throw new SearchError('NETWORK_ERROR', `${provider} search failed: network or timeout error`, provider);
    }
    if (!response.ok) throw searchErrorFromStatus(provider, response.status, `${provider} search failed: HTTP ${response.status}`);
    let data: any;
    try { data = await response.json(); }
    catch { throw new SearchError('BAD_RESPONSE', `${provider} search returned invalid JSON`, provider); }
    const retrievedAt = Date.now();
    let results: SearchResult[];
    if (provider === 'firecrawl') {
        if (data?.success === false) throw new SearchError('BAD_RESPONSE', 'Firecrawl search failed', provider);
        results = firecrawlResults(data?.data, count, retrievedAt);
    } else {
        const raw = provider === 'jina' ? data?.data : data?.results;
        if (!Array.isArray(raw)) throw new SearchError('BAD_RESPONSE', `${provider} search returned an unexpected response`, provider);
        const category = String(params.category ?? params.topic ?? params.type ?? 'general');
        results = raw.slice(0, count).filter(item => typeof item?.url === 'string' && item.url).map((item, index) => ({
            title: typeof item.title === 'string' ? item.title : '', url: item.url,
            content: searchContent(provider, item),
            ...(provider === 'keenable' && typeof item.published_at === 'string' ? { publishedDate: item.published_at } : {}),
            ...(provider === 'jina' && typeof item.content === 'string' && item.content.trim() ? { contentType: 'extracted' as const, contentCompleteness: 'unverified' as const, extractor: 'jina', extractedAt: retrievedAt } : {}),
            engine: provider, category: category === 'web' ? 'general' : category, retrievedAt, rank: index + 1,
        }));
    }
    return { query, numberOfResults: results.length, results, suggestions: [], answers: [], corrections: [], infoboxes: [], unresponsiveEngines: [] };
}
