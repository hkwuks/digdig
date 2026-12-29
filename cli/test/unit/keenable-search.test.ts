import { describe, expect, it, vi } from 'vitest';
import { externalSearch } from '../../src/external-search.js';
import { EXTERNAL_PROVIDERS } from '../../src/config.js';
import { SEARCH_PROVIDERS } from '../../src/errors.js';

describe('keenable search provider', () => {
    it('is listed as an opt-in provider', () => {
        expect(EXTERNAL_PROVIDERS).toContain('keenable');
        expect(SEARCH_PROVIDERS).toContain('keenable');
    });

    it('posts the query with X-API-Key and maps snippet', async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({
            results: [{ title: 'Title', url: 'https://example.com', snippet: 'a snippet', description: 'not used', published_at: '2026-10-30T00:00:00Z' }, { url: 'https://example.org' }],
        }));
        vi.stubGlobal('fetch', fetchMock);
        try {
            const result = await externalSearch('keenable', 'test-key', 'query', 10);
            const [url, init] = fetchMock.mock.calls[0];
            expect(url).toBe('https://api.keenable.ai/v1/search');
            expect(init.method).toBe('POST');
            expect(init.headers['X-API-Key']).toBe('test-key');
            expect(init.headers.Authorization).toBeUndefined();
            expect(JSON.parse(init.body)).toEqual({ query: 'query', max_results: 10 });
            expect(result.results[0]).toMatchObject({ engine: 'keenable', content: 'a snippet', url: 'https://example.com', title: 'Title', publishedDate: '2026-10-30T00:00:00Z' });
            expect(result.results[1].publishedDate).toBeUndefined();
        } finally { vi.unstubAllGlobals(); }
    });

    it('caps result requests at 50', async () => {
        const fetchMock = vi.fn().mockResolvedValue(Response.json({ results: [] }));
        vi.stubGlobal('fetch', fetchMock);
        try {
            await externalSearch('keenable', 'key', 'query', 80);
            expect(JSON.parse(fetchMock.mock.calls[0][1].body).max_results).toBe(50);
        } finally { vi.unstubAllGlobals(); }
    });
});
