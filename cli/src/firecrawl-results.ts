import type { SearchResult } from './service.js';
import { SearchError } from './errors.js';

export function firecrawlResults(data: Record<string, unknown> | undefined, limit: number, retrievedAt: number): SearchResult[] {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new SearchError('BAD_RESPONSE', 'Firecrawl search returned an unexpected response', 'firecrawl');
    }
    const results: SearchResult[] = [];
    for (const source of ['web', 'news', 'images']) {
        const rows = data[source];
        if (rows === undefined) continue;
        if (!Array.isArray(rows)) throw new SearchError('BAD_RESPONSE', 'Firecrawl returned invalid ' + source + ' results', 'firecrawl');
        for (const row of rows) {
            if (!row || typeof row.url !== 'string' || !row.url || results.length >= limit) continue;
            const content = source === 'news' ? row.snippet : row.description;
            results.push({
                title: typeof row.title === 'string' ? row.title : '', url: row.url,
                content: typeof content === 'string' ? content : '', engine: 'firecrawl',
                ...(source === 'images' && typeof row.imageUrl === 'string' && { imageUrl: row.imageUrl }),
                category: source === 'web' ? 'general' : source, retrievedAt, rank: results.length + 1,
            });
        }
    }
    return results;
}
