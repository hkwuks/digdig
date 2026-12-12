import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const cli = fileURLToPath(new URL('../../dist/index.js', import.meta.url));

it('discovers keyless Parallel without other tools, but neither lists nor runs it when disallowed', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dg-parallel-'));
    function dg(...args: string[]) {
        const result = spawnSync(process.execPath, [cli, ...args], {
            cwd: home, env: { HOME: home, USERPROFILE: home, PATH: home }, timeout: 5_000, encoding: 'utf8',
        });
        return { exit: result.status, output: JSON.parse(result.stdout) };
    }
    try {
        expect(dg('--engines-list')).toMatchObject({ exit: 0, output: { data: { engines: ['parallel'], serverUnavailable: true } } });
        expect(dg('PostgreSQL')).toMatchObject({ exit: 1, output: { error: { code: 'CONFIG_MISSING' } } });
        await writeFile(join(home, 'digdig.config.json'), JSON.stringify({ allowedEngines: ['google'] }));
        expect(dg('--engines-list')).toMatchObject({ exit: 1, output: { error: { code: 'CONFIG_MISSING' } } });
        expect(dg('PostgreSQL', '-e', 'parallel')).toMatchObject({ exit: 1, output: { error: { code: 'INVALID_ENGINES' } } });
    } finally {
        await rm(home, { recursive: true, force: true });
    }
});
