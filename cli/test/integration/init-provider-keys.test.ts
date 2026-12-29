import { expect, it } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { join, resolve } from 'node:path';

const cli = resolve('dist/index.js');
const providers = ['Ollama', 'DeepSeek', 'Exa', 'Tavily', 'Firecrawl', 'Jina', 'Keenable'];
function runWizard(home: string, answers: string[], existing = false, serverUrl = ''): Promise<string> {
    const prompts: [string, string][] = [
        ['SearXNG server URL', serverUrl],
        ['Default result limit', ''], ['Request timeout', ''], ['Use HTTP proxy', 'n'],
    ];
    if (existing) prompts.unshift(['Use it as base', 'y']);
    providers.forEach((provider, i) => prompts.push([`${provider} API key`, answers[i]]));
    prompts.push(['Save this configuration', 'y']);

    // Exercise readline's terminal echo path over a controlled input stream.
    const child = spawn(process.execPath, [
        '--input-type=module', '-e',
        'Object.defineProperty(process.stdin, "isTTY", {value: true}); await import(process.argv[1]);',
        pathToFileURL(cli).href, 'init',
    ], { cwd: home, env: { ...process.env, HOME: home, USERPROFILE: home }, stdio: 'pipe' });
    return new Promise((resolveRun, reject) => {
        let output = '';
        let pending = '';
        const timer = setTimeout(() => child.kill(), 15_000);
        child.stdout.on('data', chunk => {
            output += chunk.toString();
            pending += chunk.toString();
            if (prompts.length && pending.includes(prompts[0][0])) {
                const [, answer] = prompts.shift()!;
                pending = '';
                child.stdin.write(answer + '\n');
            }
        });
        child.stderr.on('data', chunk => { output += chunk.toString(); });
        child.once('error', err => { clearTimeout(timer); reject(err); });
        child.once('close', code => {
            clearTimeout(timer);
            if (code === 0 && !prompts.length) resolveRun(output);
            else reject(new Error(`Wizard exited with ${code} at ${prompts[0]?.[0]}`));
        });
    });
}

it('uses defaults for a null configuration in CLI startup and the wizard', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dg-init-null-'));
    const configFile = join(home, 'digdig.config.json');
    try {
        await writeFile(configFile, 'null');
        const help = spawnSync(process.execPath, [cli, '--help'], { cwd: home, encoding: 'utf8' });
        expect(help.status, help.stderr).toBe(0);
        expect(help.stdout).toContain('Usage: dg');
        expect(help.stderr).toContain(configFile);
        expect(help.stderr).toContain('JSON object');

        const wizard = await runWizard(home, providers.map(() => ''), true);
        expect(wizard).toContain('Starting with default settings');
        expect(JSON.parse(await readFile(configFile, 'utf8'))).toMatchObject({
            baseUrl: 'http://localhost:8080',
        });
    } finally {
        await rm(home, { recursive: true, force: true });
    }
}, 20_000);

it('can skip SearXNG and only saves supported settings when reconfiguring', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dg-init-engines-'));
    const configFile = join(home, 'digdig.config.json');
    try {
        const tavilyApiKey = 'test-tavily-key';
        await writeFile(configFile, JSON.stringify({
            baseUrl: 'http://searxng.test', defaultEngine: 'tavily', allowedEngines: ['tavily'], timeout: 31000, tavilyApiKey,
        }));
        const output = await runWizard(home, providers.map(() => ''), true, '-');
        const saved = JSON.parse(await readFile(configFile, 'utf8'));
        expect(saved).toMatchObject({ baseUrl: '', timeout: 31000, tavilyApiKey });
        expect(saved).not.toHaveProperty('defaultEngine');
        expect(saved).not.toHaveProperty('allowedEngines');
        expect(output).toContain('SearXNG server URL (- to skip)');
        expect(output).not.toContain(tavilyApiKey);
    } finally {
        await rm(home, { recursive: true, force: true });
    }
}, 20_000);

it('saves optional provider keys and preserves existing keys without echoing them', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dg-init-keys-'));
    const configFile = join(home, 'digdig', 'digdig.config.json');
    const keys = ['test-ollama-key', 'test-deepseek-key', 'test-exa-key', 'test-tavily-key', 'test-firecrawl-key', '', 'test-keenable-key'];
    try {
        const first = await runWizard(home, keys);
        expect(first).toContain('"jinaApiKey": "unset"');
        const saved = JSON.parse(await readFile(configFile, 'utf8'));
        for (const [i, provider] of providers.entries()) {
            expect(saved[`${provider.toLowerCase()}ApiKey`]).toBe(keys[i]);
            if (keys[i]) expect(first).not.toContain(keys[i]);
        }
        const replacement = 'replacement-exa-key';
        const second = await runWizard(home, ['', '', replacement, '', '', '', ''], true);
        expect(second).toContain('Exa API key (configured, Enter to keep)');
        expect(JSON.parse(await readFile(configFile, 'utf8'))).toEqual({ ...saved, exaApiKey: replacement });
        for (const key of [...keys.filter(Boolean), replacement]) expect(second).not.toContain(key);

        const projectFile = join(home, 'digdig.config.json');
        const projectSettings = { timeout: 31000, tavilyApiKey: 'project-tavily-key' };
        await writeFile(projectFile, '\uFEFF' + JSON.stringify(projectSettings));
        await runWizard(home, ['', '', '', '', '', 'project-jina-key', ''], true);
        expect(JSON.parse(await readFile(projectFile, 'utf8'))).toMatchObject({ ...projectSettings, jinaApiKey: 'project-jina-key', exaApiKey: '' });
        expect(JSON.parse(await readFile(configFile, 'utf8')).exaApiKey).toBe(replacement);
    } finally {
        await rm(home, { recursive: true, force: true });
    }
}, 45_000);
