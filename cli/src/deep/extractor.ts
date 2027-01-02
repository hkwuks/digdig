import { installedTavilyReady, installedTavilyStatus, installedTavilyExtract } from './installed-tavily.js';
import { installedFirecrawlStatus, installedFirecrawlExtract } from './installed-firecrawl.js';
import { externalExtract, supportsType, type ExternalKeys, type ExternalProvider } from './external-extract.js';
import { feedbackLog } from '../feedback-log.js';
import { installObscura, obscuraAsset, OBSCURA_VERSION } from './obscura-install.js';
/**
 * Content extraction: Defuddle (linkedom) → optional Obscura fallback, or explicit Jina Reader
 */

import { parseHTML } from 'linkedom';
import { isIP } from 'net';
import { lookup } from 'dns/promises';
import { Defuddle } from 'defuddle/node';
import { execFile } from 'child_process';
import { MIMEType, promisify, TextDecoder } from 'util';
import { homedir, arch, platform } from 'os';
import { join } from 'path';
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'fs';
import { resolveStateRoot } from '../legacy.js';

const execFileAsync = promisify(execFile);

const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_CONCURRENCY = 3;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const MIN_CONTENT_LENGTH = 100;
const OBSCURA_THRESHOLD = 50;

class UnsupportedHtmlTypeError extends Error {
    constructor(public readonly contentType: string) {
        super(`Unsupported content type: ${contentType}`);
    }
}

class ResponseTooLargeError extends Error {
    constructor(size: number, limit: number) {
        super(`Response too large: ${size} bytes (max ${limit})`);
    }
}

function isNonHtmlContentType(contentType: string): boolean {
    const type = contentType.split(';', 1)[0].trim().toLowerCase();
    return type === 'application/pdf' || type === 'application/json' || type.endsWith('+json')
        || type.startsWith('image/') || type.startsWith('audio/') || type.startsWith('video/')
        || type === 'application/msword' || type.startsWith('application/vnd.openxmlformats-officedocument.')
        || type.startsWith('application/vnd.ms-');
}

function contentTypeCharset(value: string | null): string | null {
    if (!value) return null;
    // Legacy pages use "charset = GBK", which MIMEType otherwise skips.
    const normalized = value.replace(/;\s*charset\s*=\s*/i, ';charset=');
    try { return new MIMEType(normalized).params.get('charset'); }
    catch { return null; }
}

function declaredDecoder(charset: string | null): TextDecoder | undefined {
    if (!charset) return undefined;
    // An unsupported label must not prevent a later declaration or the UTF-8 fallback.
    try { return new TextDecoder(charset); }
    catch { return undefined; }
}

function htmlDecoder(bytes: Buffer, contentType: string): TextDecoder {
    // A byte order mark takes precedence over both HTTP and in-document declarations.
    const prefix = bytes.toString('hex', 0, 3);
    if (prefix === 'efbbbf') return new TextDecoder('utf-8');
    if (prefix.startsWith('fffe')) return new TextDecoder('utf-16le');
    if (prefix.startsWith('feff')) return new TextDecoder('utf-16be');

    const header = declaredDecoder(contentTypeCharset(contentType));
    if (header) return header;

    // Only inspect the HTML prescan window. Latin-1 preserves ASCII markup byte for
    // byte, and parsing it avoids mistaking comments or script text for meta tags.
    const head = bytes.toString('latin1', 0, 1024).toLowerCase();
    if (head.includes('<meta')) {
        for (const meta of parseHTML(head).document.querySelectorAll('meta')) {
            let charset = meta.getAttribute('charset');
            if (!charset && meta.getAttribute('http-equiv')?.trim() === 'content-type') {
                charset = contentTypeCharset(meta.getAttribute('content'));
            }
            const decoder = declaredDecoder(charset);
            // A UTF-16 label inside ASCII markup is treated as UTF-8 by the HTML prescan.
            if (decoder) return decoder.encoding.startsWith('utf-16') ? new TextDecoder() : decoder;
        }
    }
    return new TextDecoder();
}

function isPublicAddress(host: string): boolean {
    if (isIP(host) === 4) {
        const [a, b] = host.split('.').map(Number);
        return !(a === 0 || a === 10 || a === 127 || a >= 224 || a === 169 && b === 254 || a === 172 && b >= 16 && b <= 31 || a === 192 && b === 168 || a === 100 && b >= 64 && b <= 127);
    }
    if (isIP(host) === 6) return !(host === '::' || host === '::1' || /^(fc|fd|fe[89ab]|ff|::ffff:)/.test(host));
    return false;
}

async function isPublicTarget(url: string): Promise<boolean> {
    try {
        const target = new URL(url);
        const host = target.hostname.toLowerCase().replace(/^\[|\]$/g, '');
        if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password || !host.includes('.') && !host.includes(':') || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) return false;
        if (isIP(host)) return isPublicAddress(host);
        const addresses = await Promise.race([
            lookup(host, { all: true }),
            new Promise<never>((_, reject) => AbortSignal.timeout(3000).addEventListener('abort', () => reject(new Error('DNS timeout')), { once: true })),
        ]);
        return addresses.length > 0 && addresses.every(item => isPublicAddress(item.address.toLowerCase()));
    } catch { return false; }
}

const OBSCURA_INSTALL_DIR = join(homedir(), '.local', 'share', 'digdig', 'obscura', OBSCURA_VERSION);
const OBSCURA_SEARCH_PATHS = [
    'obscura',
    join(homedir(), '.local/bin/obscura'),
    '/usr/local/bin/obscura',
    join(OBSCURA_INSTALL_DIR, 'obscura'),
];

const JINA_READER_BASE = 'https://r.jina.ai';
const JINA_RPM = 20; // ponytail: free tier rate limit, 1 request per 3s average
const JINA_WINDOW_MS = 60_000;

export interface ExtractorOptions {
    timeoutMs?: number;
    concurrency?: number;
    maxResponseBytes?: number;
    obscura?: boolean;
    obscuraPath?: string;
    obscuraDumpFormat?: 'html' | 'markdown';
    jina?: boolean;
    jinaApiKey?: string;
    useInstalledTavily?: boolean;
    useInstalledFirecrawl?: boolean;
    externalKeys?: ExternalKeys;
}

export interface ExtractedContent {
    title: string;
    content: string;
    excerpt: string;
    url: string;
    byline?: string;
    siteName?: string;
    length: number;
    extractedAt: number;
    error?: string;
    retryable?: boolean;
    rateLimited?: boolean;
    retryAfterMs?: number;
    retryAt?: number;
    method?: 'defuddle' | 'obscura' | 'jina' | ExternalProvider;
}

interface DeferredExtraction {
    url: string;
    deferred: true;
}

type BatchExtraction = ExtractedContent | DeferredExtraction;

interface JinaBatchState {
    rateLimited: boolean;
}

let obscuraInstall: Promise<string | null> | undefined;

async function findObscura(path?: string): Promise<string | null> {
    const candidates = path ? [path] : OBSCURA_SEARCH_PATHS;
    for (const candidate of candidates) {
        try {
            await execFileAsync(candidate, ['--version'], { timeout: 5_000 });
            return candidate;
        } catch { continue; }
    }

    if (path) return null;
    const asset = obscuraAsset(platform(), arch());
    if (!asset) return null;
    obscuraInstall ??= installObscura(asset, OBSCURA_INSTALL_DIR);
    return obscuraInstall;
}

async function defuddleExtract(html: string, url: string): Promise<ExtractedContent> {
    try {
        const { document } = parseHTML(html);
        const result = await Defuddle(document as any, url, {
            markdown: true,
            useAsync: false,
        });

        const content = (result.content || '').trim();
        if (!content) {
            return {
                title: result.title || '',
                content: '',
                excerpt: result.description || '',
                url,
                byline: result.author || undefined,
                siteName: result.site || undefined,
                length: 0,
                extractedAt: Date.now(),
                method: 'defuddle',
                error: 'Defuddle could not extract content',
            };
        }

        return {
            title: result.title || '',
            content,
            excerpt: result.description || '',
            url,
            byline: result.author || undefined,
            siteName: result.site || undefined,
            length: content.length,
            extractedAt: Date.now(),
            method: 'defuddle',
        };
    } catch (error) {
        return {
            title: '',
            content: '',
            excerpt: '',
            url,
            length: 0,
            extractedAt: Date.now(),
            method: 'defuddle',
            error: error instanceof Error ? error.message : 'Defuddle parsing failed',
        };
    }
}

async function obscuraExtract(
    url: string,
    options: { timeoutMs: number; obscuraPath?: string; dumpFormat?: 'html' | 'markdown' }
): Promise<ExtractedContent | null> {
    const obscuraBin = await findObscura(options.obscuraPath);
    if (!obscuraBin) return null;

    try {
        const dumpFormat = options.dumpFormat ?? 'html';
        const timeoutSec = Math.ceil(options.timeoutMs / 1000);

        const { stdout } = await execFileAsync(
            obscuraBin,
            ['fetch', url, '--dump', dumpFormat, '--timeout', String(timeoutSec)],
            { timeout: options.timeoutMs + 5_000, maxBuffer: 10 * 1024 * 1024 }
        );

        if (!stdout || !stdout.trim()) return null;

        if (dumpFormat === 'markdown') {
            return {
                title: '',
                content: stdout.trim(),
                excerpt: '',
                url,
                length: stdout.trim().length,
                extractedAt: Date.now(),
                method: 'obscura',
            };
        }

        const html = stdout.trim();
        const result = await defuddleExtract(html, url);
        result.method = 'obscura';
        return result;
    } catch { return null; }
}

// --- Jina Reader (r.jina.ai) with 20rpm rate limiting ---

const JINA_LOCK_STALE_MS = 30_000;

interface JinaSlotResult {
    ok: boolean;
    retryAfterMs?: number;
    retryAt?: number;
}

function jinaAcquireSlot(): JinaSlotResult {
    // Same root as sessions on purpose: a second rate-limit slot under the other
    // name would double the 20 RPM budget instead of sharing it.
    const dir = resolveStateRoot();
    const file = join(dir, 'jina-rate-limit.json');
    const lock = join(dir, '.jina-rate-limit.lock');
    mkdirSync(dir, { recursive: true });
    let acquired = false;
    try {
        try {
            mkdirSync(lock);
            acquired = true;
        }
        catch {
            try {
                if (Date.now() - statSync(lock).mtimeMs > JINA_LOCK_STALE_MS) rmSync(lock, { recursive: true, force: true });
                else throw new Error('busy');
                mkdirSync(lock);
                acquired = true;
            } catch {
                const retryAfterMs = 1_000;
                return { ok: false, retryAfterMs, retryAt: Date.now() + retryAfterMs };
            }
        }
        const now = Date.now();
        let timestamps: number[] = [];
        try { timestamps = JSON.parse(readFileSync(file, 'utf-8')).timestamps; } catch { /* corrupt state is reset by this reservation */ }
        timestamps = Array.isArray(timestamps) ? timestamps.filter(value => typeof value === 'number' && now - value < JINA_WINDOW_MS) : [];
        if (timestamps.length >= JINA_RPM) {
            const retryAt = Math.min(...timestamps) + JINA_WINDOW_MS;
            return { ok: false, retryAfterMs: Math.max(0, retryAt - now), retryAt };
        }
        timestamps.push(now); // Reserve before network; failures still consume a sent request.
        const temp = `${file}.${process.pid}.${now}.tmp`;
        writeFileSync(temp, JSON.stringify({ timestamps }), 'utf-8');
        renameSync(temp, file);
        return { ok: true };
    } finally {
        if (acquired) {
            try { rmSync(lock, { recursive: true, force: true }); } catch { /* best effort */ }
        }
    }
}

function jinaRetrySchedule(header: string | null): Pick<ExtractedContent, 'retryAfterMs' | 'retryAt'> {
    if (!header) return {};
    const now = Date.now();
    if (/^\d+$/.test(header)) {
        const retryAfterMs = Number(header) * 1000;
        const retryAt = now + retryAfterMs;
        return Number.isSafeInteger(retryAt) ? { retryAfterMs, retryAt } : {};
    }
    if (!/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/.test(header)) return {};
    const date = parseRetryHttpDate(header, now);
    if (!Number.isFinite(date)) return {};
    const retryAt = Math.max(date, now);
    return { retryAfterMs: retryAt - now, retryAt };
}

function parseRetryHttpDate(header: string, now: number): number {
    const rfc850 = /^[A-Za-z]+, (\d{2})-([A-Za-z]{3})-(\d{2}) (\d{2}:\d{2}:\d{2}) GMT$/.exec(header);
    if (!rfc850) {
        // asctime has a space after the abbreviated weekday and an implicit UTC timezone.
        return Date.parse(/^\w{3} /.test(header) ? `${header} GMT` : header);
    }

    const [, day, month, shortYear, time] = rfc850;
    const limit = new Date(now);
    limit.setUTCFullYear(limit.getUTCFullYear() + 50);
    const year = Math.floor(limit.getUTCFullYear() / 100) * 100 + Number(shortYear);
    const date = Date.parse(`${day} ${month} ${year} ${time} GMT`);
    return date > limit.getTime() ? Date.parse(`${day} ${month} ${year - 100} ${time} GMT`) : date;
}

async function jinaExtract(
    url: string,
    options: { timeoutMs: number; apiKey?: string },
    batch?: JinaBatchState
): Promise<BatchExtraction | null> {
    if (batch?.rateLimited) return { url, deferred: true };
    const slot = jinaAcquireSlot();
    if (!slot.ok) {
        if (batch) batch.rateLimited = true;
        return {
            title: '', content: '', excerpt: '', url, length: 0, extractedAt: Date.now(), method: 'jina',
            error: 'Jina Reader rate limit reached', rateLimited: true, retryAfterMs: slot.retryAfterMs, retryAt: slot.retryAt,
        };
    }

    try {
        const response = await fetch(`${JINA_READER_BASE}/${url}`, {
            headers: {
                'Accept': 'text/plain',
                'X-Respond-With': 'frontmatter',
                ...(options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {}),
            },
            signal: AbortSignal.timeout(options.timeoutMs),
        });

        if (!response.ok) {
            const limited = response.status === 429;
            if (limited && batch) batch.rateLimited = true;
            const rateLimit = limited
                ? { rateLimited: true, ...jinaRetrySchedule(response.headers.get('retry-after')) }
                : {};
            return {
                title: '', content: '', excerpt: '', url, length: 0, extractedAt: Date.now(), method: 'jina',
                error: `Jina Reader HTTP ${response.status}`,
                ...rateLimit,
            };
        }

        const text = await response.text();
        if (!text.trim()) return null;

        // Parse frontmatter: ---\nkey: value\n---\ncontent
        let title = '';
        let content = text.trim();
        const fmMatch = content.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
        if (fmMatch) {
            const meta = fmMatch[1];
            content = fmMatch[2].trim();
            const titleMatch = meta.match(/^title:\s*"?(.+?)"?\s*$/m);
            if (titleMatch) title = titleMatch[1];
        }

        if (!content) return null;

        return {
            title,
            content,
            excerpt: '',
            url,
            length: content.length,
            extractedAt: Date.now(),
            method: 'jina',
        };
    } catch { return null; }
}

export class ContentExtractor {
    private timeoutMs: number;
    private concurrency: number;
    private maxResponseBytes: number;
    private useObscura: boolean;
    private obscuraPath?: string;
    private obscuraDumpFormat: 'html' | 'markdown';
    private useJina: boolean;
    private jinaApiKey?: string;
    private useInstalledTavily: boolean;
    private useInstalledFirecrawl: boolean;
    private tavilyReady?: Promise<boolean>;
    private externalKeys: ExternalKeys;

    constructor(options?: ExtractorOptions) {
        this.timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
        this.concurrency = options?.concurrency ?? DEFAULT_CONCURRENCY;
        this.maxResponseBytes = options?.maxResponseBytes ?? MAX_RESPONSE_BYTES;
        this.useObscura = options?.obscura ?? false;
        this.obscuraPath = options?.obscuraPath;
        this.obscuraDumpFormat = options?.obscuraDumpFormat ?? 'html';
        this.useJina = options?.jina ?? false;
        this.jinaApiKey = options?.jinaApiKey;
        this.useInstalledTavily = options?.useInstalledTavily ?? false;
        this.useInstalledFirecrawl = options?.useInstalledFirecrawl ?? false;
        this.externalKeys = options?.externalKeys ?? {};
    }

    extract(url: string): Promise<ExtractedContent>;
    extract(url: string, batch: JinaBatchState): Promise<BatchExtraction>;
    async extract(url: string, batch?: JinaBatchState): Promise<BatchExtraction> {
        if (this.useJina) {
            if (!await isPublicTarget(url)) return { title: '', content: '', excerpt: '', url, length: 0, extractedAt: Date.now(), error: 'Jina requires a public HTTP(S) URL' };
            const started = Date.now();
            feedbackLog('extract_method', 'start', { provider: 'jina' });
            const jinaResult = await jinaExtract(url, { timeoutMs: this.timeoutMs, apiKey: this.jinaApiKey }, batch);
            if (jinaResult && 'deferred' in jinaResult) return jinaResult;
            feedbackLog('extract_method', jinaResult && !jinaResult.error ? 'ok' : 'error', { provider: 'jina', durationMs: Date.now() - started });
            if (jinaResult) return jinaResult;
            return {
                title: '',
                content: '',
                excerpt: '',
                url,
                length: 0,
                extractedAt: Date.now(),
                method: 'jina',
                error: 'Jina Reader could not extract content',
            };
        }

        let result: ExtractedContent | null = null;
        let contentType = '';

        const started = Date.now();
        feedbackLog('extract_method', 'start', { provider: 'defuddle' });
        try {
            const html = await this.fetchHtml(url);
            result = await defuddleExtract(html, url);
            feedbackLog('extract_method', result.error ? 'error' : 'ok', { provider: 'defuddle', durationMs: Date.now() - started });
        } catch (error) {
            feedbackLog('extract_method', 'error', { provider: 'defuddle', durationMs: Date.now() - started });
            result = {
                title: '',
                content: '',
                excerpt: '',
                url,
                length: 0,
                extractedAt: Date.now(),
                error: error instanceof Error ? error.message : String(error),
            };
            if (error instanceof UnsupportedHtmlTypeError) contentType = error.contentType;
            if (error instanceof ResponseTooLargeError) return { ...result, retryable: false };
        }

        if (result.content.length >= MIN_CONTENT_LENGTH) return result;

        // Defuddle insufficient → Obscura fallback
        if (!contentType && this.useObscura && result.content.length < OBSCURA_THRESHOLD) {
            const fallbackStarted = Date.now();
            feedbackLog('extract_method', 'start', { provider: 'obscura' });
            const obsResult = await obscuraExtract(url, {
                timeoutMs: this.timeoutMs,
                obscuraPath: this.obscuraPath,
                dumpFormat: this.obscuraDumpFormat,
            });
            feedbackLog('extract_method', obsResult && !obsResult.error ? 'ok' : 'error', { provider: 'obscura', durationMs: Date.now() - fallbackStarted });
            if (obsResult && obsResult.content.length > result.content.length) return obsResult;
        }

        if (result.content.trim() && !result.error) return result;
        if (!await isPublicTarget(url)) {
            if (result.error) result.error += '; external fallback skipped: URL is not publicly resolvable';
            return result;
        }

        // The fallback chain below used to run silently: only the three
        // built-in tiers reported anything. A URL that needed exa, tavily or
        // firecrawl left no trace, so a "why was this page empty" report could
        // not be diagnosed from the log. Each real attempt now reports with the
        // same event and fields the built-in tiers use. Attempts that never
        // happen — unsupported content type, no credential — are not logged.
        const providerFailures: string[] = [];
        for (const provider of ['exa', 'tavily', 'firecrawl', 'ollama', 'deepseek'] as const) {
            if (!supportsType(provider, contentType)) continue;
            if (this.useInstalledTavily && provider === 'tavily') {
                this.tavilyReady ??= this.externalKeys.tavily ? installedTavilyStatus().then(status => status === 'authenticated') : installedTavilyReady();
                if (await this.tavilyReady) {
                    const started = Date.now();
                    feedbackLog('extract_method', 'start', { provider });
                    const installed = await installedTavilyExtract(url, this.timeoutMs);
                    feedbackLog('extract_method', installed ? 'ok' : 'error', { provider, durationMs: Date.now() - started });
                    if (installed && installed.content.length > result.content.length) return installed;
                    providerFailures.push('tavily CLI: extraction failed');
                    continue;
                }
            }
            if (this.useInstalledFirecrawl && provider === 'firecrawl' && await installedFirecrawlStatus() === 'authenticated') {
                const started = Date.now();
                feedbackLog('extract_method', 'start', { provider });
                const installed = await installedFirecrawlExtract(url, this.timeoutMs);
                feedbackLog('extract_method', installed ? 'ok' : 'error', { provider, durationMs: Date.now() - started });
                if (installed && installed.content.length > result.content.length) return installed;
                providerFailures.push('firecrawl CLI: extraction failed');
                continue;
            }
            const key = this.externalKeys[provider];
            if (!key) continue;
            const started = Date.now();
            feedbackLog('extract_method', 'start', { provider });
            const external = await externalExtract(provider, key, url, this.timeoutMs);
            // A string return is this function's failure shape; content is
            // success even when it does not beat the earlier tiers.
            feedbackLog('extract_method', typeof external === 'string' ? 'error' : 'ok', { provider, durationMs: Date.now() - started });
            if (typeof external === 'string') providerFailures.push(`${provider}: ${external}`);
            else if (external.content.length > result.content.length) return external;
        }

        if (this.jinaApiKey && (!contentType || contentType === 'application/pdf' || contentType === 'application/msword' || contentType.startsWith('application/vnd.ms-') || contentType.startsWith('application/vnd.openxmlformats-officedocument.'))) {
            const started = Date.now();
            feedbackLog('extract_method', 'start', { provider: 'jina' });
            const jina = await jinaExtract(url, { timeoutMs: this.timeoutMs, apiKey: this.jinaApiKey }, batch);
            if (jina && 'deferred' in jina) return jina;
            feedbackLog('extract_method', jina && !jina.error ? 'ok' : 'error', { provider: 'jina', durationMs: Date.now() - started });
            if (jina && !jina.error && jina.content.length > result.content.length) return jina;
            if (jina?.rateLimited) return jina;
            if (jina?.error) providerFailures.push(`jina: ${jina.error}`);
        }
        if (providerFailures.length && result.error) result.error += `; ${providerFailures.join('; ')}`;
        return result;
    }

    private async fetchHtml(url: string): Promise<string> {
        const controller = new AbortController();
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (compatible; SxngDeepSearch/1.0)',
                'Accept': 'text/html,application/xhtml+xml',
            },
            signal: AbortSignal.any([AbortSignal.timeout(this.timeoutMs), controller.signal]),
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const contentType = response.headers.get('content-type') ?? '';
        if (isNonHtmlContentType(contentType)) {
            await response.body?.cancel();
            throw new UnsupportedHtmlTypeError(contentType.split(';', 1)[0].trim().toLowerCase());
        }

        const contentLength = response.headers.get('content-length');
        if (contentLength && parseInt(contentLength, 10) > this.maxResponseBytes) {
            controller.abort();
            void response.body?.cancel().catch(() => {});
            throw new ResponseTooLargeError(parseInt(contentLength, 10), this.maxResponseBytes);
        }

        if (!response.body) return '';
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let bytes = 0;
        try {
            for (;;) {
                const { done, value } = await reader.read();
                if (done) break;
                bytes += value.byteLength;
                if (bytes > this.maxResponseBytes) {
                    void reader.cancel().catch(() => {});
                    controller.abort();
                    throw new ResponseTooLargeError(bytes, this.maxResponseBytes);
                }
                chunks.push(value);
            }
        } finally {
            reader.releaseLock();
        }
        const body = Buffer.concat(chunks, bytes);
        return htmlDecoder(body, contentType).decode(body);
    }

    async extractFromHtml(html: string, url: string): Promise<ExtractedContent> {
        return defuddleExtract(html, url);
    }

    async extractBatch(urls: string[]): Promise<BatchExtraction[]> {
        const results: BatchExtraction[] = [];
        const jinaBatch: JinaBatchState = { rateLimited: false };
        for (let i = 0; i < urls.length; i += this.concurrency) {
            if (this.useJina && jinaBatch.rateLimited) {
                return [...results, ...urls.slice(i).map(url => ({ url, deferred: true as const }))];
            }
            const batch = urls.slice(i, i + this.concurrency);
            const batchResults = await Promise.all(batch.map(url => this.extract(url, jinaBatch)));
            results.push(...batchResults);
        }
        return results;
    }
}
