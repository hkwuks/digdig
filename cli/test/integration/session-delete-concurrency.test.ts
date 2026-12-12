import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { spawn, type ChildProcess } from 'child_process';
import { join, resolve } from 'path';
import { pathToFileURL } from 'url';
import { runSessionDelete } from '../../src/commands/session.js';
import { runExtract } from '../../src/commands/extract.js';
import type { ContentExtractor } from '../../src/deep/extractor.js';
import { appendSessionResults, initSessionDir, loadSessionResults } from '../../src/deep/session.js';
import { withSessionWrite } from '../../src/deep/session-store.js';

const race = vi.hoisted(() => ({ afterRead: undefined as undefined | ((session: string, value: unknown) => void) }));
vi.mock('../../src/deep/session-store.js', async importOriginal => {
    const store = await importOriginal<typeof import('../../src/deep/session-store.js')>();
    return {
        ...store,
        withSessionRead: (session: string, action: Parameters<typeof store.withSessionRead>[1]) => {
            const value = store.withSessionRead(session, action);
            race.afterRead?.(session, value);
            return value;
        },
    };
});

describe('session deletion while extraction is active', () => {
    let root = '';
    let worker: ChildProcess | undefined;

    afterEach(async () => {
        vi.restoreAllMocks();
        race.afterRead = undefined;
        if (worker && worker.exitCode === null && worker.signalCode === null) {
            const stopped = new Promise<void>(resolveExit => worker!.once('exit', () => resolveExit()));
            worker.kill();
            await stopped;
        }
        worker = undefined;
        if (root) rmSync(root, { recursive: true, force: true });
        root = '';
    });

    async function startExtraction(sessionDir: string, search = false): Promise<ChildProcess> {
        const moduleUrl = pathToFileURL(resolve('dist/commands/extract.js')).href;
        const cliUrl = pathToFileURL(resolve('dist/runCli.js')).href;
        const program = search ? `
            import { runCli } from ${JSON.stringify(cliUrl)};
            const service = { async search(query) {
                process.stdout.write('WAITING\\n');
                await new Promise(resolve => process.stdin.once('data', resolve));
                return { query: query.query, results: [], suggestions: [], answers: [] };
            }};
            const code = await runCli(['query', '--session', process.argv[1], '--format', 'json'], service);
            if (code !== null) process.exitCode = code;
        ` : `
            import { runExtract } from ${JSON.stringify(moduleUrl)};
            const extractor = { async extractBatch(urls) {
                process.stdout.write('WAITING\\n');
                await new Promise(resolve => process.stdin.once('data', resolve));
                return urls.map(url => ({ url, title: 'Article', excerpt: 'body',
                    content: 'An extracted body that must be written back safely.',
                    length: 51, extractedAt: Date.now(), method: 'defuddle' }));
            }};
            const code = await runExtract(extractor, { session: process.argv[1] });
            process.exitCode = code;
        `;
        worker = spawn(process.execPath, ['--input-type=module', '-e', program, sessionDir], {
            cwd: root, env: { ...process.env, HOME: root, USERPROFILE: root }, stdio: ['pipe', 'pipe', 'pipe'],
        });
        const child = worker;
        let stderr = '';
        child.stderr!.on('data', data => { stderr += String(data); });
        await new Promise<void>((resolveReady, reject) => {
            const timer = setTimeout(() => reject(new Error(`extraction did not start: ${stderr}`)), 10000);
            child.stdout!.once('data', data => {
                clearTimeout(timer);
                String(data).includes('WAITING') ? resolveReady() : reject(new Error(`unexpected worker output: ${String(data)}`));
            });
            child.once('error', error => { clearTimeout(timer); reject(error); });
            child.once('exit', code => { clearTimeout(timer); reject(new Error(`worker exited early ${code}: ${stderr}`)); });
        });
        return child;
    }

    function setUpdatedAt(sessionDir: string, updatedAt: number): void {
        withSessionWrite(sessionDir, db => {
            const row = db.prepare("SELECT data FROM session_meta WHERE key = 'meta'").get();
            const meta = JSON.parse(String(row!.data));
            meta.updatedAt = updatedAt;
            db.prepare("UPDATE session_meta SET data = ? WHERE key = 'meta'").run(JSON.stringify(meta));
        });
    }

    it('reports the session busy without deleting it while extraction waits, then allows deletion', async () => {
        root = mkdtempSync(join(process.cwd(), '.session-delete-concurrency-'));
        const sessionDir = join(root, 'active');
        initSessionDir(sessionDir);
        appendSessionResults(sessionDir, [{
            url: 'https://example.com/article', title: 'Article',
            origins: [{ tool: 'test', query: 'test' }],
        }]);

        const child = await startExtraction(sessionDir);

        const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        expect(await runSessionDelete(['active'], undefined, root)).toBe(1);
        expect(existsSync(sessionDir)).toBe(true);
        expect(JSON.parse(String(output.mock.lastCall![0]))).toMatchObject({
            status: 'error', error: { code: 'SESSION_BUSY', details: { busyNames: ['active'], deleted: 0 } },
        });
        expect(loadSessionResults(sessionDir)).toHaveLength(1);
        symlinkSync(sessionDir, join(root, 'alias'), process.platform === 'win32' ? 'junction' : 'dir');
        expect(await runSessionDelete(['alias'], undefined, root)).toBe(1);
        expect(JSON.parse(String(output.mock.lastCall![0])).error.code).toBe('SESSION_BUSY');

        const done = new Promise<number | null>(resolveExit => child.once('exit', code => resolveExit(code)));
        child.stdin!.end('continue\n');
        expect(await done).toBe(0);
        worker = undefined;
        expect(loadSessionResults(sessionDir)[0].content).toContain('written back safely');
        expect(await runSessionDelete(['active'], undefined, root)).toBe(0);
        expect(existsSync(sessionDir)).toBe(false);
    }, 20000);

    it('protects a session while a CLI search waits for its provider', async () => {
        root = mkdtempSync(join(process.cwd(), '.session-delete-concurrency-'));
        const sessionDir = join(root, 'active');
        initSessionDir(sessionDir);
        writeFileSync(join(root, 'digdig.config.json'), JSON.stringify({ baseUrl: 'http://127.0.0.1:8080' }));
        const child = await startExtraction(sessionDir, true);
        const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        expect(await runSessionDelete(['active'], undefined, root)).toBe(1);
        expect(existsSync(sessionDir)).toBe(true);
        expect(JSON.parse(String(output.mock.lastCall![0])).error.code).toBe('SESSION_BUSY');
        const done = new Promise<number | null>(resolveExit => child.once('exit', code => resolveExit(code)));
        child.stdin!.end('continue\n');
        expect(await done).toBe(0);
        worker = undefined;
        expect(await runSessionDelete(['active'], undefined, root)).toBe(0);
    }, 20000);

    it('prevents competing extraction on the same session while allowing other sessions and later requests', async () => {
        root = mkdtempSync(join(process.cwd(), '.session-delete-concurrency-'));
        const active = join(root, 'active');
        const other = join(root, 'other');
        const alias = join(root, 'alias');
        const url = 'https://example.com/article';
        for (const session of [active, other]) {
            initSessionDir(session);
            appendSessionResults(session, [{ url, title: 'Article' }]);
        }
        symlinkSync(active, alias, process.platform === 'win32' ? 'junction' : 'dir');
        const child = await startExtraction(active);
        const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        const extractBatch = vi.fn(async (urls: string[]) => urls.map(url => ({
            url, title: 'Article', content: 'Another extraction', excerpt: '', length: 18, extractedAt: 1,
        })));
        const extractor = { extractBatch } as unknown as ContentExtractor;
        for (const options of [{ session: active }, { session: alias, urls: [url] }]) {
            expect(await runExtract(extractor, options)).toBe(1);
            expect(JSON.parse(String(output.mock.lastCall![0])).error).toMatchObject({
                code: 'SESSION_BUSY', retryable: true,
            });
        }
        expect(extractBatch).not.toHaveBeenCalled();
        expect(loadSessionResults(active)[0]).toMatchObject({ contentType: 'search' });
        expect(loadSessionResults(active)[0].failureCount).toBeUndefined();

        expect(await runExtract(extractor, { session: other })).toBe(0);
        const done = new Promise<number | null>(resolveExit => child.once('exit', resolveExit));
        child.stdin!.end('continue\n');
        expect(await done).toBe(0);
        worker = undefined;
        expect(await runExtract(extractor, { session: active, urls: [url] })).toBe(0);
        expect(extractBatch).toHaveBeenCalledTimes(2);
    }, 20000);

    it('deletes idle expired sessions but reports and preserves an expired active session', async () => {
        root = mkdtempSync(join(process.cwd(), '.session-delete-concurrency-'));
        const active = join(root, 'active');
        const expired = join(root, 'expired');
        initSessionDir(active);
        appendSessionResults(active, [{
            url: 'https://example.com/article', title: 'Article',
            origins: [{ tool: 'test', query: 'test' }],
        }]);
        initSessionDir(expired);
        setUpdatedAt(active, Date.now() - 7200000);
        setUpdatedAt(expired, Date.now() - 7200000);
        await startExtraction(active);

        const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        expect(await runSessionDelete([], '1', root)).toBe(1);
        expect(existsSync(active)).toBe(true);
        expect(existsSync(expired)).toBe(false);
        const reply = JSON.stringify(output.mock.calls);
        expect(reply).toMatch(/busy/i);
        expect(reply).toContain('active');
        expect(reply).toContain('expired');
    }, 20000);

    it('allows deletion after an active process is terminated', async () => {
        root = mkdtempSync(join(process.cwd(), '.session-delete-concurrency-'));
        const active = join(root, 'active');
        initSessionDir(active);
        appendSessionResults(active, [{
            url: 'https://example.com/article', title: 'Article',
            origins: [{ tool: 'test', query: 'test' }],
        }]);
        const child = await startExtraction(active);
        const stopped = new Promise<void>(resolveExit => child.once('exit', () => resolveExit()));
        child.kill();
        await stopped;
        worker = undefined;
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        expect(await runSessionDelete(['active'], undefined, root)).toBe(0);
        expect(existsSync(active)).toBe(false);
    }, 20000);

    it('does not delete a session updated after the age snapshot was read', async () => {
        root = mkdtempSync(join(process.cwd(), '.session-delete-concurrency-'));
        const recent = join(root, 'recent');
        initSessionDir(recent);
        const old = Date.now() - 7200000;
        setUpdatedAt(recent, old);
        let updateSucceeded = false;
        let updateBlocked = false;
        race.afterRead = (session, value) => {
            if (session !== recent || !value || typeof value !== 'object' || !('updatedAt' in value) || value.updatedAt !== old) return;
            race.afterRead = undefined;
            try {
                setUpdatedAt(recent, Date.now());
                updateSucceeded = true;
            } catch (error) {
                if ((error as { code?: string }).code !== 'SESSION_BUSY') throw error;
                updateBlocked = true;
            }
        };
        vi.spyOn(console, 'log').mockImplementation(() => undefined);
        await runSessionDelete([], '1', root);
        expect(updateSucceeded || updateBlocked).toBe(true);
        if (updateSucceeded) expect(existsSync(recent)).toBe(true);
    });
});
