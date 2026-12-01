import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

const providers = ['ollama', 'deepseek', 'exa', 'tavily', 'firecrawl', 'jina'] as const;
let dir: string;

describe('provider API key configuration', () => {
    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'dg-config-keys-'));
        vi.spyOn(process, 'cwd').mockReturnValue(dir);
        vi.stubEnv('HOME', dir);
        vi.stubEnv('USERPROFILE', dir);
        vi.resetModules();
        for (const provider of providers) {
            const variable = `${provider.toUpperCase()}_API_KEY`;
            for (const prefix of ['', 'DIGDIG_', 'SEARXNG_']) vi.stubEnv(prefix + variable, '');
        }
    });
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllEnvs();
        vi.resetModules();
        rmSync(dir, { recursive: true, force: true });
    });

    it.each(providers)('reads the saved %s key and ignores inherited keys', async provider => {
        const field = `${provider}ApiKey` as const;
        const variable = `${provider.toUpperCase()}_API_KEY`;
        for (const prefix of ['', 'DIGDIG_', 'SEARXNG_']) vi.stubEnv(prefix + variable, 'ignored');
        expect((await import('../../src/config.js')).config[field]).toBe('');
        writeFileSync(join(dir, 'digdig.config.json'), JSON.stringify({ [field]: 'saved' }));
        vi.resetModules();
        expect((await import('../../src/config.js')).config[field]).toBe('saved');
    });

    it('loads provider keys and settings from a UTF-8 file with a BOM', async () => {
        const saved = { exaApiKey: 'saved-exa-key', timeout: 31000 };
        writeFileSync(join(dir, 'digdig.config.json'), '\uFEFF' + JSON.stringify(saved));
        expect((await import('../../src/config.js')).config).toMatchObject(saved);
    });

    it('uses the first configuration file without merging in user secrets', async () => {
        const userDir = join(dir, 'digdig');
        mkdirSync(userDir);
        writeFileSync(join(userDir, 'digdig.config.json'), JSON.stringify({ exaApiKey: 'user-key', timeout: 3000 }));
        expect((await import('../../src/config.js')).config.exaApiKey).toBe('user-key');
        writeFileSync(join(dir, 'digdig.config.json'), JSON.stringify({ feedbackLogging: true, suppressDeprecationWarnings: true }));
        vi.resetModules();
        const { config } = await import('../../src/config.js');
        expect(config).toMatchObject({ exaApiKey: '', timeout: 25000, feedbackLogging: true, suppressDeprecationWarnings: true });
    });
});
