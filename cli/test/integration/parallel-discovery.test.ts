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
        legacyConfig: false,
        exit: 0,
        output: { data: { engines: ['parallel'], serverUnavailable: true } },
    },
    {
        name: 'explains how to use a direct provider without SearXNG',
        args: ['PostgreSQL'],
        legacyConfig: false,
        exit: 1,
        output: { error: { code: 'CONFIG_MISSING' }, hint: expect.stringContaining('-e parallel') },
    },
    {
        name: 'lists Parallel even when an old config contained an allowlist',
        args: ['--engines-list'],
        legacyConfig: true,
        exit: 0,
        output: { data: { engines: ['parallel'], serverUnavailable: true } },
    },
    {
        name: 'uses the SearXNG default even when an old config named a direct default',
        args: ['PostgreSQL'],
        legacyConfig: true,
        exit: 1,
        output: { error: { code: 'CONFIG_MISSING' } },
    },
    {
        name: 'recognizes a direct engine outside the old allowlist',
        args: ['PostgreSQL', '-e', 'deepseek'],
        legacyConfig: true,
        exit: 1,
        output: { error: { code: 'PROVIDER_NOT_CONFIGURED' } },
    },
])('$name', async ({ args, legacyConfig, exit, output }) => {
    const home = await mkdtemp(join(tmpdir(), 'dg-parallel-'));
    try {
        if (legacyConfig) {
            await writeFile(join(home, 'digdig.config.json'), JSON.stringify({ defaultEngine: 'parallel', allowedEngines: ['google'] }));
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
