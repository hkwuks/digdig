/** Runtime configuration is read from the first matching project or user file. */
import { existsSync, readFileSync } from 'fs';
import { homedir } from 'os';
import { join } from 'path';

export const EXTERNAL_PROVIDERS = ['ollama', 'deepseek', 'exa', 'tavily', 'firecrawl', 'jina'] as const;
export type ExternalProvider = typeof EXTERNAL_PROVIDERS[number];

/** Let installed CLIs use their own saved login without inheriting a provider key. */
export function providerCliEnv(provider: 'tavily' | 'firecrawl'): NodeJS.ProcessEnv {
    const key = `${provider.toUpperCase()}_API_KEY`;
    return Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toUpperCase() !== key));
}

export interface SearXNGConfig extends Record<`${ExternalProvider}ApiKey`, string> {
    baseUrl: string;
    defaultEngine: string;
    allowedEngines: string[];
    defaultLimit: number;
    defaultFormat: 'json' | 'md';
    useProxy: boolean;
    proxyUrl: string;
    timeout: number;
    feedbackLogging: boolean;
    suppressDeprecationWarnings: boolean;
    redundancyThreshold: number;
    redundancyBigramThreshold: number;
}

export const DEFAULT_CONFIG: SearXNGConfig = {
    baseUrl: '',
    defaultEngine: '',
    allowedEngines: [],
    defaultLimit: 10,
    defaultFormat: 'md',
    useProxy: false,
    proxyUrl: '',
    // Must outlast SearXNG's own `outgoing.max_request_timeout` (upstream
    // default 10.0s, and this repository's recommended settings.yml raises it
    // to 25.0). A client that gives up first reports a timeout while the
    // server is still working, which is indistinguishable from a dead server.
    timeout: 25000,
    ollamaApiKey: '',
    deepseekApiKey: '',
    exaApiKey: '',
    tavilyApiKey: '',
    firecrawlApiKey: '',
    jinaApiKey: '',
    feedbackLogging: false,
    suppressDeprecationWarnings: false,
    redundancyThreshold: 0.7,
    redundancyBigramThreshold: 0.5,
};

/**
 * The config file in effect, or `null` when none exists.
 *
 * New name wins in both scopes and does so silently: both files existing is the
 * normal shape of a transition, not a conflict to report.
 */
export function resolveConfigPath(): string | null {
    const cwdConfig = join(process.cwd(), 'digdig.config.json');
    if (existsSync(cwdConfig)) return cwdConfig;

    const cwdLegacy = join(process.cwd(), 'sxng.config.json');
    if (existsSync(cwdLegacy)) {
        return cwdLegacy;
    }

    const homeConfig = join(homedir(), 'digdig', 'digdig.config.json');
    if (existsSync(homeConfig)) return homeConfig;

    const homeLegacy = join(homedir(), 'sxng-cli', 'sxng.config.json');
    if (existsSync(homeLegacy)) {
        return homeLegacy;
    }

    return null;
}

export function readConfigFile(configPath: string): Partial<SearXNGConfig> {
    const contents = readFileSync(configPath, 'utf-8');
    const parsed: unknown = JSON.parse(contents.replace(/^\uFEFF/, ''));
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Configuration must contain a JSON object.');
    }
    return parsed as Partial<SearXNGConfig>;
}

function loadConfigFile(configPath: string | null): Partial<SearXNGConfig> {
    if (!configPath) {
        return {};
    }

    try {
        return readConfigFile(configPath);
    } catch {
        console.warn(`[config] Could not load "${configPath}" as a JSON object. Using defaults.`);
        return {};
    }
}

/**
 * Take a numeric field from the config file only if it really is a number.
 *
 * Checking the top-level shape does not validate individual fields.
 * Invalid numeric fields fall back to their defaults.
 *
 * Falling back rather than failing is deliberate — one typo in a shared config
 * file should not make the CLI unusable — so the fallback is reported on stderr,
 * which keeps the JSON envelope on stdout clean.
 */
function numericFromFile(name: string, value: unknown, defaultValue: number): number {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    console.warn(`[config] ${name} must be a number; ignoring ${JSON.stringify(value) ?? String(value)} and using ${defaultValue}`);
    return defaultValue;
}

function mergeConfig(configPath: string | null): SearXNGConfig {
    const config: SearXNGConfig = { ...DEFAULT_CONFIG };

    const fileConfig = loadConfigFile(configPath);
    config.feedbackLogging = fileConfig.feedbackLogging === true;
    config.suppressDeprecationWarnings = fileConfig.suppressDeprecationWarnings === true;
    if (fileConfig.baseUrl !== undefined) config.baseUrl = fileConfig.baseUrl;
    if (fileConfig.defaultEngine !== undefined) config.defaultEngine = fileConfig.defaultEngine;
    if (fileConfig.allowedEngines !== undefined) config.allowedEngines = fileConfig.allowedEngines;
    if (fileConfig.defaultLimit !== undefined) config.defaultLimit = numericFromFile('defaultLimit', fileConfig.defaultLimit, DEFAULT_CONFIG.defaultLimit);
    if (fileConfig.defaultFormat !== undefined) config.defaultFormat = fileConfig.defaultFormat;
    if (fileConfig.useProxy !== undefined) config.useProxy = fileConfig.useProxy;
    if (fileConfig.proxyUrl !== undefined) config.proxyUrl = fileConfig.proxyUrl;
    if (fileConfig.timeout !== undefined) config.timeout = numericFromFile('timeout', fileConfig.timeout, DEFAULT_CONFIG.timeout);
    if (fileConfig.redundancyThreshold !== undefined) config.redundancyThreshold = numericFromFile('redundancyThreshold', fileConfig.redundancyThreshold, DEFAULT_CONFIG.redundancyThreshold);
    if (fileConfig.redundancyBigramThreshold !== undefined) config.redundancyBigramThreshold = numericFromFile('redundancyBigramThreshold', fileConfig.redundancyBigramThreshold, DEFAULT_CONFIG.redundancyBigramThreshold);
    for (const provider of EXTERNAL_PROVIDERS) {
        const field = `${provider}ApiKey` as const;
        const saved = fileConfig[field];
        config[field] = typeof saved === 'string' ? saved.trim() : '';
    }

    return config;
}

export const configPath = resolveConfigPath();
export const config: SearXNGConfig = mergeConfig(configPath);

export function invalidEngineConfigField(): 'defaultEngine' | 'allowedEngines' | undefined {
    if (typeof config.defaultEngine !== 'string') return 'defaultEngine';
    if (!Array.isArray(config.allowedEngines) || !config.allowedEngines.every(engine => typeof engine === 'string')) {
        return 'allowedEngines';
    }
}
