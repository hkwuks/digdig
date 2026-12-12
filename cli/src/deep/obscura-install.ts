import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { chmod, mkdir, mkdtemp, rename, rm, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export const OBSCURA_VERSION = 'v0.2.9';
const RELEASE_BASE = `https://github.com/h4ckf0r0day/obscura/releases/download/${OBSCURA_VERSION}`;
const MAX_ARCHIVE_BYTES = 128 * 1024 * 1024;
// https://github.com/h4ckf0r0day/obscura/releases/expanded_assets/v0.2.9
const ASSET_DIGESTS: Readonly<Partial<Record<string, string>>> = {
    'obscura-aarch64-linux.tar.gz': 'ef709abd0ebe8f1c777c8bf6b143420a9469a4982e3426f3eb626adcf029a527',
    'obscura-x86_64-linux.tar.gz': 'c96b3997f6a9993b113d3f680d4c0799583dace51bc6329803b34d9ec9c71b25',
    'obscura-aarch64-macos.tar.gz': '4b3dbc9326c935954c6e7f7f119d5e0919b7e9c8647e713f415b87bd036813ca',
    'obscura-x86_64-macos.tar.gz': '0d5a69b6a6cdecb3632df354962fe539f51640b8e0b8f79476a9134ceab817ef',
};

interface ObscuraAsset {
    url: string;
    sha256: string;
}

export function obscuraAsset(os: NodeJS.Platform, cpu: string): ObscuraAsset | undefined {
    if (os !== 'linux' && os !== 'darwin') return;
    if (cpu !== 'x64' && cpu !== 'arm64') return;
    const filename = `obscura-${cpu === 'x64' ? 'x86_64' : 'aarch64'}-${os === 'linux' ? 'linux' : 'macos'}.tar.gz`;
    const sha256 = ASSET_DIGESTS[filename];
    if (sha256) return { url: `${RELEASE_BASE}/${filename}`, sha256 };
}

async function downloadVerifiedArchive(asset: ObscuraAsset, archive: string): Promise<void> {
    const response = await fetch(asset.url, { signal: AbortSignal.timeout(60_000) });
    const body = response.body;
    if (!response.ok || !body || Number(response.headers.get('content-length')) > MAX_ARCHIVE_BYTES) {
        await body?.cancel();
        throw new Error('Obscura archive download failed or exceeded the size limit');
    }

    const hash = createHash('sha256');
    let bytes = 0;
    await pipeline(
        Readable.fromWeb(body),
        async function* (chunks: AsyncIterable<Buffer>) {
            for await (const chunk of chunks) {
                bytes += chunk.length;
                if (bytes > MAX_ARCHIVE_BYTES) throw new Error('Obscura archive exceeded the size limit');
                hash.update(chunk);
                yield chunk;
            }
        },
        createWriteStream(archive, { flags: 'wx' }),
    );
    if (hash.digest('hex') !== asset.sha256) throw new Error('Obscura archive checksum mismatch');
}

export async function installObscura(asset: ObscuraAsset, targetDir: string): Promise<string | null> {
    const parent = dirname(targetDir);
    let staging: string | undefined;
    try {
        await mkdir(parent, { recursive: true });
        staging = await mkdtemp(join(parent, '.obscura-'));
        const archive = join(staging, 'download.tar.gz');
        await downloadVerifiedArchive(asset, archive);

        const unpacked = join(staging, 'unpacked');
        await mkdir(unpacked);
        await execFileAsync('tar', ['-xzf', archive, '-C', unpacked], { timeout: 15_000 });
        const executable = join(unpacked, 'obscura');
        await chmod(executable, 0o755);
        const worker = join(unpacked, 'obscura-worker');
        if (await stat(worker, { throwIfNoEntry: false })) await chmod(worker, 0o755);
        await execFileAsync(executable, ['--version'], { timeout: 5_000 });

        const installed = join(targetDir, 'obscura');
        try {
            await rename(unpacked, targetDir);
        } catch (error) {
            const code = (error as NodeJS.ErrnoException).code;
            if (code !== 'EEXIST' && code !== 'ENOTEMPTY') throw error;
            // A concurrent installer may have published its completed directory first.
            await execFileAsync(installed, ['--version'], { timeout: 5_000 });
        }
        return installed;
    } catch {
        return null;
    } finally {
        if (staging) await rm(staging, { recursive: true, force: true }).catch(() => {});
    }
}
