import { installedTavilyReady, installedTavilyStatus, installedTavilyExtract } from './installed-tavily.js';
import { installedFirecrawlStatus, installedFirecrawlExtract } from './installed-firecrawl.js';
import { externalExtract, supportsType, type ExternalKeys, type ExternalProvider } from './external-extract.js';
import { feedbackLog } from '../feedback-log.js';
/**
 * Content extraction: Defuddle (linkedom) → optional Obscura fallback, or explicit Jina Reader
 */

import { parseHTML } from 'linkedom';
import { isIP } from 'net';
import { lookup } from 'dns/promises';
import { Defuddle } from 'defuddle/node';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { homedir, arch, platform } from 'os';
import { join } from 'path';
import { mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'fs';
import { mkdir, chmod, writeFile, rm } from 'fs/promises';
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

const OBSCURA_SEARCH_PATHS = [
    'obscura',
    join(homedir(), '.local/bin/obscura'),
    '/usr/local/bin/obscura',
];

const OBSCURA_INSTALL_DIR = join(homedir(), '.local', 'bin');
const OBSCURA_INSTALL_PATH = join(OBSCURA_INSTALL_DIR, 'obscura');
const OBSCURA_RELEASE_DOWNLOAD_BASE = 'https://github.com/h4ckf0r0day/obscura/releases/latest/download';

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
    retryAfterMs?: number;
    retryAt?: number;
    method?: 'defuddle' | 'obscura' | 'jina' | ExternalProvider;
}

let _obscuraAvailable: boolean | null = null;
let _obscuraInstallAttempted = false;

function getObscuraTarballName(): string | null {
    const p = platform();
    const a = arch();
    if (p === 'linux' && a === 'x64') return 'obscura-x86_64-linux.tar.gz';
    if (p === 'linux' && a === 'arm64') return 'obscura-aarch64-linux.tar.gz';
    if (p === 'darwin' && a === 'x64') return 'obscura-x86_64-macos.tar.gz';
    if (p === 'darwin' && a === 'arm64') return 'obscura-aarch64-macos.tar.gz';
    return null;
}

export function obscuraDownloadUrl(tarball: string): string {
    return `${OBSCURA_RELEASE_DOWNLOAD_BASE}/${tarball}`;
}

async function installObscura(): Promise<string | null> {
    if (_obscuraInstallAttempted) return null;
    _obscuraInstallAttempted = true;

    const tarball = getObscuraTarballName();
    if (!tarball) return null;

    try {
        const response = await fetch(obscuraDownloadUrl(tarball), { signal: AbortSignal.timeout(60_000) });
        if (!response.ok) return null;

        const archive = Buffer.from(await response.arrayBuffer());

        await mkdir(OBSCURA_INSTALL_DIR, { recursive: true });
        const tmpTarball = join(OBSCURA_INSTALL_DIR, `${tarball}.downloading`);
        await writeFile(tmpTarball, archive);

        await execFileAsync('tar', ['-xzf', tmpTarball, '-C', OBSCURA_INSTALL_DIR], { timeout: 15_000 });
        await rm(tmpTarball, { force: true });

        await chmod(OBSCURA_INSTALL_PATH, 0o755);
        // ponytail: chmod worker best-effort, may not exist in future releases
        await chmod(join(OBSCURA_INSTALL_DIR, 'obscura-worker'), 0o755).catch(() => {});

        await execFileAsync(OBSCURA_INSTALL_PATH, ['--version'], { timeout: 5_000 });

        _obscuraAvailable = true;
        return OBSCURA_INSTALL_PATH;
    } catch {
        // Clean up partial artifacts
        try {
            await rm(OBSCURA_INSTALL_PATH, { force: true });
            const tmpTarball = join(OBSCURA_INSTALL_DIR, `${tarball}.downloading`);
            await rm(tmpTarball, { force: true });
        } catch { /* best-effort */ }

        _obscuraAvailable = false;
        return null;
    }
}

async function findObscura(path?: string): Promise<string | null> {
    const candidates = path ? [path] : OBSCURA_SEARCH_PATHS;
    for (const candidate of candidates) {
        try {
            await execFileAsync(candidate, ['--version'], { timeout: 5_000 });
            return candidate;
        } catch { continue; }
    }

    // Auto-install if no explicit path was given and not already attempted
    if (!path && !_obscuraInstallAttempted) {
        const installed = await installObscura();
        if (installed) return installed;
    }

    return null;
}

async function isObscuraAvailable(path?: string): Promise<boolean> {
    if (_obscuraAvailable !== null && !path) return _obscuraAvailable;
    const found = await findObscura(path);
    const available = found !== null;
    if (!path) _obscuraAvailable = available;
    return available;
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

async function jinaExtract(
    url: string,
    options: { timeoutMs: number; apiKey?: string }
): Promise<ExtractedContent | null> {
    const slot = jinaAcquireSlot();
    if (!slot.ok) {
        return {
            title: '', content: '', excerpt: '', url, length: 0, extractedAt: Date.now(), method: 'jina',
            error: 'Jina Reader rate limit reached', retryAfterMs: slot.retryAfterMs, retryAt: slot.retryAt,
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
            const retrySeconds = Number(response.headers?.get('retry-after'));
            const retryAfterMs = response.status === 429 && Number.isFinite(retrySeconds) && retrySeconds > 0 ? retrySeconds * 1000 : undefined;
            return {
                title: '', content: '', excerpt: '', url, length: 0, extractedAt: Date.now(), method: 'jina',
                error: `Jina Reader HTTP ${response.status}`,
                ...(retryAfterMs ? { retryAfterMs, retryAt: Date.now() + retryAfterMs } : {}),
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

    async extract(url: string): Promise<ExtractedContent> {
        if (this.useJina) {
            if (!await isPublicTarget(url)) return { title: '', content: '', excerpt: '', url, length: 0, extractedAt: Date.now(), error: 'Jina requires a public HTTP(S) URL' };
            const started = Date.now();
            feedbackLog('extract_method', 'start', { provider: 'jina' });
            const jinaResult = await jinaExtract(url, { timeoutMs: this.timeoutMs, apiKey: this.jinaApiKey });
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
            if (error instanceof ResponseTooLargeError) return result;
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
            const jina = await jinaExtract(url, { timeoutMs: this.timeoutMs, apiKey: this.jinaApiKey });
            feedbackLog('extract_method', jina && !jina.error ? 'ok' : 'error', { provider: 'jina', durationMs: Date.now() - started });
            if (jina && !jina.error && jina.content.length > result.content.length) return jina;
            if (jina?.retryAfterMs && result.error) return jina;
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
        return new TextDecoder().decode(Buffer.concat(chunks, bytes));
    }

    async extractFromHtml(html: string, url: string): Promise<ExtractedContent> {
        return defuddleExtract(html, url);
    }

    async extractBatch(urls: string[]): Promise<ExtractedContent[]> {
        const results: ExtractedContent[] = [];
        for (let i = 0; i < urls.length; i += this.concurrency) {
            const batch = urls.slice(i, i + this.concurrency);
            const batchResults = await Promise.all(batch.map(u => this.extract(u)));
            results.push(...batchResults);
        }
        return results;
    }
}
