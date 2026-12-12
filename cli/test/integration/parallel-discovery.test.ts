import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const cli = fileURLToPath(new URL('../../dist/index.js', import.meta.url));

it.each([
    {
        name: 'lists keyless Parallel without other tools',
        args: ['--engines-list'],
        restrictEngines: false,
        exit: 0,
        output: { data: { engines: ['parallel'], serverUnavailable: true } },
    },
    {
        name: 'does not use Parallel as the default search backend',
        args: ['PostgreSQL'],
        restrictEngines: false,
        exit: 1,
        output: { error: { code: 'CONFIG_MISSING' } },
    },
    {
        name: 'omits Parallel from discovery when disallowed',
        args: ['--engines-list'],
        restrictEngines: true,
        exit: 1,
        output: { error: { code: 'CONFIG_MISSING' } },
    },
    {
        name: 'rejects explicit Parallel selection when disallowed',
        args: ['PostgreSQL', '-e', 'parallel'],
        restrictEngines: true,
        exit: 1,
        output: { error: { code: 'INVALID_ENGINES' } },
    },
])('$name', async ({ args, restrictEngines, exit, output }) => {
    const home = await mkdtemp(join(tmpdir(), 'dg-parallel-'));
    try {
        if (restrictEngines) {
            await writeFile(join(home, 'digdig.config.json'), JSON.stringify({ allowedEngines: ['google'] }));
        }
        const result = spawnSync(process.execPath, [cli, ...args], {
            cwd: home, env: { HOME: home, USERPROFILE: home, PATH: home }, timeout: 5_000, encoding: 'utf8',
        });
        if (result.error) throw result.error;
        expect(result.status, result.stderr).toBe(exit);
        expect(JSON.parse(result.stdout)).toMatchObject(output);
    } finally {
        await rm(home, { recursive: true, force: true });
    }
}, 10_000);
