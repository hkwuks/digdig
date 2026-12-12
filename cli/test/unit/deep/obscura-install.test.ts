import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installObscura, obscuraAsset } from '../../../src/deep/obscura-install.js';

const run = vi.hoisted(() => vi.fn());
vi.mock('node:child_process', () => ({
    execFile: Object.assign(vi.fn(), { [Symbol.for('nodejs.util.promisify.custom')]: run }),
}));

describe('Obscura assets', () => {
    it.each([
        ['linux', 'x64', 'x86_64-linux'],
        ['linux', 'arm64', 'aarch64-linux'],
        ['darwin', 'x64', 'x86_64-macos'],
        ['darwin', 'arm64', 'aarch64-macos'],
    ] as const)('pins the %s %s archive and digest', (os, cpu, asset) => {
        expect(obscuraAsset(os, cpu)).toEqual({
            url: `https://github.com/h4ckf0r0day/obscura/releases/download/v0.2.9/obscura-${asset}.tar.gz`,
            sha256: expect.stringMatching(/^[a-f0-9]{64}$/),
        });
    });

    it('does not select an archive for unsupported platforms', () => {
        expect(obscuraAsset('win32', 'x64')).toBeUndefined();
        expect(obscuraAsset('linux', 'ia32')).toBeUndefined();
    });
});

describe('Obscura installation', () => {
    const archive = 'fixture archive bytes';
    const asset = {
        url: 'https://example.test/obscura.tar.gz',
        sha256: createHash('sha256').update(archive).digest('hex'),
    };
    let root: string;
    let destination: string;

    beforeEach(async () => {
        root = await mkdtemp(join(tmpdir(), 'digdig-obscura-'));
        destination = join(root, 'version');
        run.mockReset();
    });

    afterEach(async () => {
        vi.unstubAllGlobals();
        await rm(root, { recursive: true, force: true });
    });

    it('checks the bytes before unpacking and publishes together only after the version check', async () => {
        const fetchMock = vi.fn(async () => new Response(archive));
        vi.stubGlobal('fetch', fetchMock);
        run.mockImplementation(async (bin: string, args: string[]) => {
            expect(await readdir(root)).not.toContain('version');
            if (bin === 'tar') {
                expect(await readFile(args[1], 'utf8')).toBe(archive);
                await writeFile(join(args[3], 'obscura'), 'binary');
                await writeFile(join(args[3], 'obscura-worker'), 'worker');
            } else {
                expect(args).toEqual(['--version']);
                expect(await readFile(bin, 'utf8')).toBe('binary');
            }
            return { stdout: '', stderr: '' };
        });

        expect(await installObscura(asset, destination)).toBe(join(destination, 'obscura'));
        expect(fetchMock).toHaveBeenCalledWith(asset.url, expect.objectContaining({ signal: expect.any(AbortSignal) }));
        expect(run.mock.calls.map(([bin, args]) => bin === 'tar' ? 'tar' : args[0])).toEqual(['tar', '--version']);
        expect(await readdir(root)).toEqual(['version']);
        expect(await readFile(join(destination, 'obscura-worker'), 'utf8')).toBe('worker');
    });

    it.each([
        ['mismatched checksum', () => new Response('different bytes')],
        ['HTTP failure', () => new Response('unavailable', { status: 503 })],
        ['oversized response', () => new Response(archive, { headers: { 'content-length': String(129 * 1024 * 1024) } })],
    ] as const)('does not unpack or execute after %s', async (_label, response) => {
        vi.stubGlobal('fetch', vi.fn(async () => response()));
        await mkdir(destination);
        const previous = join(destination, 'obscura');
        await writeFile(previous, 'existing install');

        expect(await installObscura(asset, destination)).toBeNull();
        expect(run).not.toHaveBeenCalled();
        expect(await readdir(root)).toEqual(['version']);
        expect(await readFile(previous, 'utf8')).toBe('existing install');
    });

    it('leaves no installed files when the verified binary fails its version check', async () => {
        vi.stubGlobal('fetch', vi.fn(async () => new Response(archive)));
        run.mockImplementation(async (bin: string, args: string[]) => {
            if (bin === 'tar') {
                await writeFile(join(args[3], 'obscura'), 'binary');
                return { stdout: '', stderr: '' };
            }
            throw new Error('version check failed');
        });

        expect(await installObscura(asset, destination)).toBeNull();
        expect(run).toHaveBeenCalledTimes(2);
        expect(await readdir(root)).toEqual([]);
    });
});
