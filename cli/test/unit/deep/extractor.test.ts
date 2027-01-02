vi.mock('dns/promises', () => ({ lookup: vi.fn().mockResolvedValue([{ address: '93.184.216.34', family: 4 }]) }));
import { describe, expect, it, vi } from 'vitest';
import { ContentExtractor } from '../../../src/deep/extractor.js';

const execFileAsync = vi.hoisted(() => vi.fn());
vi.mock('child_process', async (importOriginal) => {
    const original = await importOriginal<typeof import('child_process')>();
    const execFile = Object.assign(vi.fn(), { [Symbol.for('nodejs.util.promisify.custom')]: execFileAsync });
    return { ...original, execFile };
});

describe('ContentExtractor', () => {
    describe('HTML character encoding', () => {
        // Raw GBK bytes for 中文测试. A string Response would encode the fixture as UTF-8.
        const gbk = Buffer.from('d6d0cec4b2e2cad4', 'hex');
        const utf8 = Buffer.from('中文测试');
        const page = (text: Buffer, meta = '') => Buffer.concat([
            Buffer.from(`<html><head>${meta}</head><body><article><p>`),
            text,
            Buffer.from('</p></article></body></html>'),
        ]);
        const withBom = '\uFEFF' + page(utf8).toString();

        it.each([
            ['HTTP charset', 'text/html; charset=gbk', page(gbk)],
            ['HTTP over conflicting meta', 'text/html; CHARSET="GBK"', page(gbk, '<meta charset="utf-8">')],
            ['HTML charset', 'text/html', page(gbk, '<META CHARSET=GBK>')],
            ['legacy HTML declaration', 'text/html', page(gbk, '<meta content="text/html; charset=gb2312" http-equiv="Content-Type">')],
            ['spaces around the legacy charset separator', 'text/html', page(gbk, '<meta http-equiv="Content-Type" content="text/html; charset = GBK">')],
            ['unknown HTTP charset with valid meta', 'text/html; charset=unknown', page(gbk, '<meta charset="gbk">')],
            ['unknown charset', 'text/html; charset=unknown', page(utf8, '<meta charset="unknown">')],
            ['commented declaration', 'text/html', page(utf8, '<!-- <meta charset=gbk> -->')],
            ['UTF-16 label in ASCII markup', 'text/html', page(utf8, '<meta charset=utf-16>')],
            ['no declaration', 'text/html', page(utf8)],
            ['UTF-8 BOM over HTTP', 'text/html; charset=gbk', Buffer.from(withBom)],
            ['UTF-16LE BOM', 'text/html', Buffer.from(withBom, 'utf16le')],
            ['UTF-16BE BOM', 'text/html', Buffer.from(withBom, 'utf16le').swap16()],
        ] as const)('decodes an HTML response with %s', async (_, contentType, bytes) => {
            vi.stubGlobal('fetch', vi.fn(async () => new Response(bytes, { headers: { 'content-type': contentType } })));
            try {
                const result = await new ContentExtractor().extract('https://example.com/article');
                expect(result).toMatchObject({ content: '中文测试', method: 'defuddle' });
            } finally { vi.unstubAllGlobals(); }
        });
    });

    it.each([1, 49, 50, 99, 100])('retains a real extracted body of %i characters', async (size) => {
        const content = '文'.repeat(size);
        execFileAsync.mockReset().mockRejectedValue(new Error('unavailable'));
        vi.stubGlobal('fetch', vi.fn(async () => new Response(`<html><body><article><p>${content}</p></article></body></html>`)));
        try {
            const result = await new ContentExtractor({ obscura: true, obscuraPath: 'missing-obscura-test-binary' }).extract('https://example.com/article');
            expect(result.content).toBe(content);
            expect(result.error).toBeUndefined();
            expect(result.method).toBe('defuddle');
            expect(result.length).toBe(content.length);
        } finally { vi.unstubAllGlobals(); }
    });

    it('uses and identifies an actually invoked better Obscura fallback', async () => {
        execFileAsync.mockReset().mockImplementation(async (_bin, args) => args[0] === '--version'
            ? { stdout: '1', stderr: '' }
            : { stdout: 'Fallback body with more content 😀', stderr: '' });
        vi.stubGlobal('fetch', vi.fn(async () => new Response('<html><body><p>Short</p></body></html>')));
        try {
            const result = await new ContentExtractor({ obscura: true, obscuraPath: 'test-obscura', obscuraDumpFormat: 'markdown' }).extract('https://example.com/article');
            expect(execFileAsync).toHaveBeenCalledTimes(2);
            expect(result).toMatchObject({ method: 'obscura', content: 'Fallback body with more content 😀', length: 'Fallback body with more content 😀'.length });
        } finally { vi.unstubAllGlobals(); }
    });

    it('reports UTF-16 content length rather than word count', async () => {
        const result = await new ContentExtractor().extractFromHtml('<html><body><article><p>Hello world 😀</p></article></body></html>', 'https://example.com');
        expect(result.content).toContain('😀');
        expect(result.length).toBe(result.content.length);
    });

    it('keeps network and blank-page failures as failures', async () => {
        vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('network down')).mockResolvedValueOnce(new Response('<html><body></body></html>')));
        try {
            expect((await new ContentExtractor().extract('https://example.com/network')).error).toContain('network down');
            expect((await new ContentExtractor().extract('https://example.com/blank')).error).toBeTruthy();
        } finally { vi.unstubAllGlobals(); }
    });

    it.each(['application/pdf', 'application/json', 'image/png'])('does not send %s to the HTML browser fallback', async (type) => {
        execFileAsync.mockReset();
        const fetchMock = vi.fn(async () => new Response('not html', { headers: { 'content-type': type } }));
        vi.stubGlobal('fetch', fetchMock);
        try {
            const result = await new ContentExtractor({ obscura: true, obscuraPath: 'test-obscura' }).extract('https://example.com/document');
            expect(result.error).toContain(`Unsupported content type: ${type}`);
            expect(execFileAsync).not.toHaveBeenCalled();
            expect(fetchMock).toHaveBeenCalledTimes(1);
        } finally { vi.unstubAllGlobals(); }
    });

    it('uses the actual HTML response type rather than a misleading PDF suffix', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response('<html><body><p>Actual HTML body</p></body></html>', { headers: { 'content-type': 'text/html' } })));
        try {
            const result = await new ContentExtractor().extract('https://example.com/report.pdf');
            expect(result).toMatchObject({ method: 'defuddle', content: 'Actual HTML body' });
        } finally { vi.unstubAllGlobals(); }
    });

    it('uses Jina directly when an Agent explicitly requests it', async () => {
        const url = 'https://example.com/article';
        const jinaContent = 'J'.repeat(120);

        const fetchMock = vi.fn(async () => ({
            ok: true,
            text: async () => jinaContent,
        }));
        vi.stubGlobal('fetch', fetchMock);

        try {
            const result = await new ContentExtractor({ jina: true }).extract(url);

            expect(result.method).toBe('jina');
            expect(result.content).toBe(jinaContent);
            expect(fetchMock).toHaveBeenCalledTimes(1);
            expect(fetchMock).toHaveBeenCalledWith(
                `https://r.jina.ai/${url}`,
                expect.any(Object),
            );
        } finally {
            vi.unstubAllGlobals();
        }
    });
});
