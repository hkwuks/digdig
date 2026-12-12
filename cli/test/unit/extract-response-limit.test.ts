import { afterEach, describe, expect, it, vi } from 'vitest';
import { ContentExtractor } from '../../src/deep/extractor.js';
import { runExtract } from '../../src/commands/extract.js';

vi.mock('dns/promises', () => ({ lookup: vi.fn().mockResolvedValue([{ address: '93.184.216.34', family: 4 }]) }));

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('bounded HTML response', () => {
  it.each([false, true])('keeps the oversized URL non-retryable when a transient failure is present: %s', async transient => {
    const oversized = 'https://example.com/large';
    const unavailable = 'https://example.com/unavailable';
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === oversized) {
        return new Response('longer than five bytes', { headers: { 'content-type': 'text/html' } });
      }
      throw new Error('temporary connection failure');
    }));
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const urls = transient ? [oversized, unavailable] : [oversized];

    expect(await runExtract(new ContentExtractor({ maxResponseBytes: 5 }), { urls })).toBe(1);
    const receipt = JSON.parse(log.mock.lastCall![0]);
    expect(receipt).toMatchObject({
      status: 'error',
      error: {
        code: 'EXTRACT_FAILED',
        retryable: transient,
        details: { failed: urls },
      },
    });
    expect(receipt.error.details.failureDetails[0]).toMatchObject({
      url: oversized,
      failure: { code: 'tool', message: expect.stringMatching(/too large/i), retryable: false },
    });
  });

  it('cancels an oversized chunked response and does not invoke a fallback', async () => {
    let cancelled = false;
    let reads = 0;
    const chunks = ['abc', 'def', 'ghi', 'jkl'];
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (reads === chunks.length) { controller.close(); return; }
        controller.enqueue(new TextEncoder().encode(chunks[reads++]));
      },
      cancel() { cancelled = true; },
    });
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response(body, { headers: { 'content-type': 'text/html' } }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await new ContentExtractor({ maxResponseBytes: 5, externalKeys: { exa: 'test-key' } }).extract('https://example.com/page');
    expect(result.error).toMatch(/too large/i);
    expect(cancelled).toBe(true);
    expect(reads).toBeLessThan(chunks.length);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('counts UTF-8 bytes rather than JavaScript characters', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('汉字', { headers: { 'content-type': 'text/html' } })));
    const result = await new ContentExtractor({ maxResponseBytes: 5 }).extract('https://example.com/page');
    expect(result.error).toMatch(/too large/i);
  });

  it('rejects an oversized stream even when Content-Length understates it', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('abcdef', {
      headers: { 'content-type': 'text/html', 'content-length': '1' },
    })));
    const result = await new ContentExtractor({ maxResponseBytes: 5 }).extract('https://example.com/page');
    expect(result.error).toMatch(/too large/i);
  });

  it('accepts the exact byte limit and decodes split UTF-8 characters', async () => {
    const html = `<html><body><article>${'普通文本 search '.repeat(20)}</article></body></html>`;
    const bytes = new TextEncoder().encode(html);
    let offset = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (offset === bytes.length) { controller.close(); return; }
        controller.enqueue(bytes.slice(offset, ++offset));
      },
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { headers: { 'content-type': 'text/html' } })));
    const result = await new ContentExtractor({ maxResponseBytes: bytes.length }).extract('https://example.com/page');
    expect(result.error).toBeUndefined();
    expect(result.content).toContain('普通文本');
  });
});
