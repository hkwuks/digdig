/**
 * digdig - Interactive Configuration Setup
 */

import { writeFileSync, existsSync, mkdirSync, renameSync, rmSync } from 'fs';
import { randomUUID } from 'crypto';
import { dirname, resolve } from 'path';
import { homedir } from 'os';
import readline from 'readline';
import { Writable } from 'stream';
import { DEFAULT_CONFIG, EXTERNAL_PROVIDERS, readConfigFile, resolveConfigPath, type SearXNGConfig } from './config.js';
import { PROVIDER_LABEL } from './errors.js';

export type { SearXNGConfig } from './config.js';

class ConfiguratorInterface {
    private rl: readline.Interface;
    private hideInput = false;

    constructor() {
        this.rl = readline.createInterface({
            input: process.stdin,
            terminal: Boolean(process.stdin.isTTY),
            historySize: 0,
            output: new Writable({
                write: (chunk, _encoding, done) => {
                    if (!this.hideInput) process.stdout.write(chunk);
                    done();
                },
            }),
        });
    }

    async question(prompt: string, defaultValue?: string): Promise<string> {
        return new Promise((resolve) => {
            const displayPrompt = defaultValue ? `${prompt} [${defaultValue}]: ` : `${prompt}: `;
            this.rl.question(displayPrompt, (answer) => {
                resolve(answer.trim() || defaultValue || '');
            });
        });
    }

    async confirm(prompt: string, defaultValue: boolean = true): Promise<boolean> {
        const answer = await this.question(
            `${prompt} (${defaultValue ? 'Y/n' : 'y/N'})`,
            defaultValue ? 'y' : 'n'
        );
        return answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes';
    }

    async apiKey(label: string, existing: string): Promise<string> {
        process.stdout.write(`${label} API key (${existing ? 'configured, Enter to keep' : 'Enter to skip'}): `);
        this.hideInput = true;
        try {
            const answer = await new Promise<string>(resolve => this.rl.question('', resolve));
            return answer.trim() || existing;
        } finally {
            this.hideInput = false;
            process.stdout.write('\n');
        }
    }

    close(): void {
        this.rl.close();
    }
}

export async function initConfig(): Promise<number> {
    const existingPath = resolveConfigPath();
    const configDir = existingPath && dirname(existingPath) === process.cwd()
        ? process.cwd()
        : resolve(homedir(), 'digdig');
    const configPath = resolve(configDir, 'digdig.config.json');
    const configurator = new ConfiguratorInterface();

    console.log('\n📝 digdig Configuration Setup\n');
    console.log('Configure SearXNG and optional direct search providers.\n');

    let config: SearXNGConfig = { ...DEFAULT_CONFIG, baseUrl: 'http://localhost:8080' };

    // Load existing config if available
    if (existingPath) {
        const useExisting = await configurator.confirm(`Found existing config (${existingPath}). Use it as base`);
        if (useExisting) {
            try {
                const existing = readConfigFile(existingPath);
                config = { ...config, ...existing };
                console.log('✓ Loaded existing configuration\n');
            } catch {
                console.log(`⚠ Could not load "${existingPath}" as a JSON object. Starting with default settings.\n`);
            }
        }
    }

    // Configure baseUrl
    console.log('--- SearXNG Server Configuration ---');
    config.baseUrl = await configurator.question(
        'SearXNG server URL',
        config.baseUrl
    );

    console.log('\n--- dg Search Engine Selection ---');
    const currentEngine = typeof config.defaultEngine === 'string' ? config.defaultEngine : '';
    const engineChoice = await configurator.question(
        `Default search engine [${currentEngine || 'none'}] (Enter to keep, - for none)`
    );
    config.defaultEngine = engineChoice === '-' ? '' : engineChoice || currentEngine;

    // Configure allowed engines
    config.allowedEngines = Array.isArray(config.allowedEngines)
        ? config.allowedEngines.filter(engine => typeof engine === 'string')
        : [];
    const allowedChoice = await configurator.question(
        `Allowed engines [${config.allowedEngines.join(', ') || 'all'}] (comma-separated, Enter to keep, - to allow all)`
    );
    if (allowedChoice === '-') {
        config.allowedEngines = [];
    } else if (allowedChoice) {
        config.allowedEngines = allowedChoice.split(',').map(engine => engine.trim()).filter(Boolean);
    }

    // Configure default limit
    console.log('\n--- Result Settings ---');
    const limitStr = await configurator.question(
        'Default result limit',
        String(config.defaultLimit)
    );
    config.defaultLimit = Math.max(1, parseInt(limitStr, 10) || 10);

    // Configure timeout
    const timeoutStr = await configurator.question(
        'Request timeout (milliseconds, minimum 12000)',
        String(config.timeout)
    );
    // SearXNG's own `max_request_timeout` is 10.0s upstream, so anything under
    // 12000 makes the client hang up on a server that is still working.
    config.timeout = Math.max(12000, parseInt(timeoutStr, 10) || 25000);

    // Configure proxy
    console.log('\n--- Proxy Configuration ---');
    const useProxy = await configurator.confirm('Use HTTP proxy', config.useProxy);
    config.useProxy = useProxy;

    if (useProxy) {
        config.proxyUrl = await configurator.question(
            'Proxy URL',
            config.proxyUrl
        );
    } else {
        config.proxyUrl = '';
    }

    console.log('\n--- Direct search providers (optional) ---');
    console.log('Parallel MCP is keyless. Select it with dg -e parallel "<query>" (subject to Allowed engines).');
    console.log('Enter keys to save in digdig.config.json. Skip services you use through your Agent host.');
    const summary = { ...config };
    for (const provider of EXTERNAL_PROVIDERS) {
        const field = `${provider}ApiKey` as const;
        config[field] = await configurator.apiKey(PROVIDER_LABEL[provider], config[field]);
        summary[field] = config[field] ? 'configured' : 'unset';
    }

    // Review and confirm
    console.log('\n--- Configuration Summary ---');
    console.log(JSON.stringify(summary, null, 2));

    const confirm = await configurator.confirm(`\nSave this configuration to ${configPath}`);
    configurator.close();

    if (confirm) {
        try {
            // Ensure config directory exists
            if (!existsSync(configDir)) {
                mkdirSync(configDir, { recursive: true });
            }
            const tempPath = `${configPath}.${randomUUID()}.tmp`;
            try {
                writeFileSync(tempPath, JSON.stringify(config, null, 2), { mode: 0o600, flag: 'wx' });
                renameSync(tempPath, configPath);
            } finally {
                rmSync(tempPath, { force: true });
            }
            console.log(`\n✓ Configuration saved to ${configPath}`);
            console.log('\n✨ Setup complete! You can now use digdig to search.\n');
            console.log('Try it out:');
            console.log('  dg "TypeScript tutorial"\n');
            return 0;
        } catch (error) {
            console.error(`\n✗ Failed to save configuration: ${error instanceof Error ? error.message : String(error)}`);
            return 1;
        }
    } else {
        console.log('\n❌ Configuration not saved.');
        return 1;
    }
}
