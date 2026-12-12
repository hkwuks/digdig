import { installedFirecrawlStatus, installedFirecrawlSearch } from './deep/installed-firecrawl.js';
import { installedTavilySearch, installedTavilyStatus } from './deep/installed-tavily.js';
import { directFilters, isTimeRange, type FilterKey, type NativeParams, type SearchFilters } from './search-filters.js';
import { externalSearch, searchLimits } from './external-search.js';
import { parallelSearch, PARALLEL_MAX_RESULTS } from './parallel-search.js';
import { feedbackLog, feedbackError } from './feedback-log.js';
/**
 * SearXNG CLI - CLI Runner (Commander-based)
 */

import { Command } from 'commander';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(__dirname, '../package.json'), 'utf-8'));
import { SearXNGService, SearchOptions, SearchResult, SearchResponse, assertSearXNGConfig } from './service.js';
import { SessionStateError } from './deep/session-lock.js';
import { withSessionContext } from './deep/session-use.js';
import { createSuccessEnvelope, createErrorEnvelope } from './protocol.js';
import { SearchError } from './errors.js';
import { config, EXTERNAL_PROVIDERS as KEYED_PROVIDERS } from './config.js';
import { OllamaService, MAX_RESULTS as OLLAMA_MAX_RESULTS } from './ollama-service.js';
import { DeepSeekService, MAX_RESULTS as DEEPSEEK_MAX_RESULTS } from './deepseek-service.js';
import { initConfig } from './init.js';
import { runExtract, ExtractOptions } from './commands/extract.js';
import { runGraphAdd, GraphAddOptions } from './commands/graph-add.js';
import { runResultsAdd, runResultsPending, ResultsAddOptions } from './commands/results-add.js';
import { runDocIndex } from './commands/doc-index.js';
import { runDocSearch } from './commands/doc-search.js';
import { runGraphObfuscateCommand, GraphObfuscateOptions } from './commands/graph-obfuscate.js';
import { ContentExtractor } from './deep/extractor.js';
import { resultUrlKey, sourceKey } from './deep/dedupe.js';
import { fuseResults, mergeEnvelopeMetadata } from './deep/fuse.js';
import { deserializeGraph, graphStats } from './deep/graph.js';
import { initSessionDir, resolveSessionPath, appendAndInjectSessionResults, loadSessionResults, loadSessionRounds, loadSessionQueryHistory, recordSuccessfulQuery, loadSessionGraph, listPendingGraph, countPendingResults, getPendingResults, approveAndInjectResults, hasVerifiedContent, setSkipped } from './deep/session.js';
import { runSessionList, runSessionDelete, getDefaultSessionRoot } from './commands/session.js';
import { graphPreprocess } from './deep/graph-preprocess.js';
import { checkQueryRedundancy, RedundancyConfig } from './deep/query-redundancy.js';
import { buildPendingReport, describeResult, PendingReport } from './deep/pending-facts.js';
import { getStrategyInfo } from './deep/search-strategy.js';
import { getSessionAnalysis } from './deep/iteration-data.js';
import { runCoverage } from './commands/coverage.js';
import { runGraphExplore } from './commands/graph-explore.js';
import { runGraphDrill } from './commands/graph-drill.js';
import { runGraphTraverse } from './commands/graph-traverse.js';
import { runGraphSearch } from './commands/graph-search.js';
import { runClaimAdd, runClaimList } from './commands/claim.js';
import { runEvidenceSearch, runEvidenceVerify, runEvidenceList } from './commands/evidence.js';
import { runVerdictList } from './commands/verdict.js';
import { runPolicyAggregate, runReviewList } from './commands/review.js';
import { runSourceRelations } from './commands/source-relations.js';
import { readSessionJsonInput } from './commands/json-input.js';
import { DirectedGraph } from 'graphology';
import { writeFileSync, existsSync } from 'fs';

/**
 * The text a human or Agent should see for one result.
 *
 * `snippet` is what the provider offered as a display blurb, `excerpt` is the
 * same slot after the result entered a session, and `content` is the fallback:
 * a search body when no shorter text exists, and the extracted body otherwise.
 * `||` rather than `??` — an empty string and a missing field are the same thing
 * to a display layer. This is not used for the `--quality` pending list, which
 * reviews extracted bodies and must read `content` itself.
 */
function displayText(result: { snippet?: string; excerpt?: string; content?: string }): string {
    return result.snippet || result.excerpt || result.content || '';
}

/**
 * How many engines returned this result, naming each and its rank.
 *
 * Only shown when more than one engine agreed. A single-engine result is the
 * common case and saying "1 engine" on every line is noise; two engines
 * independently placing a URL is the thing worth surfacing, because it is the
 * only part of the ordering a reader can check against its own judgement.
 */
function agreementLabel(votes: SearchResult['votes']): string {
    if (!votes || votes.length < 2) return '';
    const parts = votes.map(vote => `${vote.engine} #${vote.position}`);
    return ` [${votes.length} engines: ${parts.join(', ')}]`;
}

interface ProviderScope {
    forwarded: FilterKey[];
    notForwarded: FilterKey[];
    unconfirmed?: FilterKey[];
}

interface FilterScope {
    requested: SearchFilters;
    providers: Record<string, ProviderScope>;
}

function searchFilterScope(options: SearchFilters, attempts: SearchAttempt[]): { filterScope?: FilterScope } {
    const requested = {
        ...(options.timeRange && { timeRange: options.timeRange }),
        ...(options.language && { language: options.language }),
        ...(options.page !== undefined && { page: options.page }),
        ...(options.categories?.length && { categories: options.categories }),
    };
    const keys = Object.keys(requested) as FilterKey[];
    if (!keys.length || !attempts.length) return {};
    const providers: Record<string, ProviderScope> = {};
    for (const attempt of attempts) {
        // All queries in a batch use the same filters. A successful response
        // confirms this route even when another query on the same route failed.
        if (attempt.status === 'error' && providers[attempt.provider]) continue;
        const mapped = attempt.provider === 'searxng' ? keys : attempt.mapped ?? [];
        providers[attempt.provider] = {
            forwarded: attempt.status === 'ok' ? mapped : [],
            notForwarded: keys.filter(key => !mapped.includes(key)),
            ...(attempt.status === 'error' && mapped.length && { unconfirmed: mapped }),
        };
    }
    return { filterScope: { requested, providers } };
}

function filterScopeNote(scope?: FilterScope): string {
    if (!scope) return '';
    const lines: string[] = [];
    for (const [name, route] of Object.entries(scope.providers)) {
        const values = (keys: FilterKey[]) => keys.map(key => `${key}=${scope.requested[key]}`).join(', ');
        if (route.forwarded.length) lines.push(`${name} forwarded ${values(route.forwarded)}.`);
        if (route.notForwarded.length) lines.push(`${name} did not forward ${values(route.notForwarded)}.`);
        if (route.unconfirmed?.length) lines.push(`${name} request failed, forwarding unconfirmed for ${values(route.unconfirmed)}.`);
    }
    return lines.join('\n');
}

function formatAsMarkdown(data: any): string {
    const lines: string[] = [];

    lines.push(`## Search: ${data.query || 'Unknown'}`);
    lines.push('');

    const answers = (data.answers ?? []).map((answer: SearchResponse['answers'][number]) =>
        typeof answer === 'string' ? answer : answer?.answer ?? JSON.stringify(answer)
    ).filter(Boolean);
    if (answers.length) {
        lines.push('**Direct answers**', '');
        for (const answer of answers) lines.push(answer, '');
    }

    const results = data.results || [];
    if (results.length > 0) {
        lines.push(`**${results.length}** results`);
        lines.push('');

        for (let i = 0; i < results.length; i++) {
            const r = results[i];
            let scoreIndicator = '';
            if (r.score !== undefined && r.score !== null) {
                scoreIndicator = ` [Source score: ${r.score}]`;
            }
            lines.push(`### ${i + 1}. [${r.title || 'No Title'}](${r.url || '#'})${scoreIndicator}${agreementLabel(r.votes)}`);
            lines.push('');

            if (r.imageUrl) lines.push(`[Image](${r.imageUrl})`, '');
            if (displayText(r)) {
                lines.push(displayText(r));
                lines.push('');
            }

            const meta: string[] = [];
            if (r.rank !== undefined) meta.push(`Rank: ${r.rank}`);
            meta.push(`Engine: ${r.engine || 'unknown'}`);
            if (r.contentCompleteness === 'unverified') meta.push('Content completeness: unverified');
            if (r.category) meta.push(`Category: ${r.category}`);
            if (r.publishedDate) meta.push(`Published: ${r.publishedDate}`);
            if (r.retrievedAt) meta.push(`Retrieved: ${new Date(r.retrievedAt).toISOString()}`);
            if (r.fusionScore !== undefined) meta.push(`Fusion score: ${r.fusionScore}`);
            lines.push(meta.join(' · '));
            lines.push('');
        }
    } else if (!answers.length) {
        lines.push('No results found.');
        lines.push('');
    }

    if (data.providerResults?.length) {
        for (const item of data.providerResults) {
            if (item.paginationError) lines.push(`Partial ${item.provider} results: page ${item.paginationError.page} failed (${item.paginationError.code}).`, '');
        }
        lines.push('**Search providers:** ' + data.providerResults.map((item: any) => `${item.provider} (${item.query}): ${item.status}${item.error ? ` (${item.error})` : ''}, received ${item.received}, returned ${item.returned}`).join(' · '));
        lines.push('');
    }

    if (data.unresponsiveEngines && data.unresponsiveEngines.length > 0) {
        // The reason travels with the name: "google" alone reads as a blip,
        // "google (Suspended: access denied)" reads as a reason to stop asking.
        const unresponsive = data.unresponsiveEngines.map((entry: any) => {
            const engine = typeof entry === 'string' ? entry : entry?.engine ?? '';
            const reason = typeof entry === 'string' ? '' : entry?.reason ?? '';
            return reason ? `${engine} (${reason})` : engine;
        }).filter(Boolean).join(', ');
        lines.push(`*Unresponsive: ${unresponsive}*`);
        lines.push('');
    }

    const note = filterScopeNote(data.filterScope);
    if (note) {
        lines.push(note);
        lines.push('');
    }

    // Same place and form as the unresponsive-engine line: both describe the
    // request that was made, not the results that came back.
    if (data.limitNotes && data.limitNotes.length > 0) {
        const capped = data.limitNotes
            .map((entry: any) => `${entry.provider} (asked for ${entry.requested}, provider caps at ${entry.applied})`)
            .join(', ');
        lines.push(`*Limit capped: ${capped}*`);
        lines.push('');
    }

    if (data.suggestions && data.suggestions.length > 0) {
        lines.push('**Suggestions:** ' + data.suggestions.join(' · '));
        lines.push('');
    }

    return lines.join('\n');
}

function formatOutput(data: any, format: 'json' | 'md'): string {
    if (format === 'md') return formatAsMarkdown(data);
    return JSON.stringify(data, null, 2);
}

function formatPreprocessAsMarkdown(data: any): string {
    const lines: string[] = [];
    lines.push('## Graph Preprocess Results');
    lines.push('');
    lines.push(`**Strategy:** ${data.tokenizationStrategy}`);
    lines.push(`**Coverage:** ${data.resultsWithContent}/${data.totalResults} results with content`);
    lines.push(`**Rounds:** ${data.roundsCovered}`);
    if (data.coOccurrenceTruncated) lines.push('*Co-occurrence matrix was truncated*');
    lines.push('');

    if (data.coOccurrences?.length) {
        lines.push('### Co-occurrences');
        lines.push('');
        lines.push('| Term 1 | Term 2 | Count |');
        lines.push('|--------|--------|-------|');
        for (const p of data.coOccurrences.slice(0, 20)) {
            lines.push(`| ${p.term1} | ${p.term2} | ${p.count} |`);
        }
        lines.push('');
    }

    if (data.existingEntities?.length) {
        lines.push('### Existing Entities');
        lines.push('');
        for (const e of data.existingEntities) {
            lines.push(`- ${e.label} (degree: ${e.degree}${e.entityType ? `, type: ${e.entityType}` : ''})`);
        }
        lines.push('');
    }

    if (data.resultProvenance?.length) {
        lines.push('### Result Provenance');
        lines.push('');
        lines.push('| ID | URL | Title | Rounds |');
        lines.push('|----|-----|-------|--------|');
        for (const result of data.resultProvenance) {
            lines.push(`| ${result.id} | ${result.url} | ${result.title} | ${result.rounds.join(', ') || '-'} |`);
        }
        lines.push('');
    }

    return lines.join('\n');
}

function formatFactsAsMarkdown(facts: PendingReport): string {
    const lines: string[] = [];
    lines.push('## Session Facts');
    lines.push('');
    lines.push(`**Results:** ${facts.total} — ${facts.extracted} with an extracted body, ${facts.unextracted} without`);
    lines.push(`**Sources:** ${facts.sources}`);
    if (facts.sourceList.length) lines.push(`**Source list:** ${facts.sourceList.join(' · ')}`);
    lines.push('');

    if (facts.jinaSearchWarnings?.length) {
        lines.push('**Jina search content needs completeness review:** ' + facts.jinaSearchWarnings.map(item => `${item.id} (${item.url})`).join(' · '));
        lines.push('');
    }

    if (facts.pending.length) {
        lines.push(`**Awaiting approval:** ${facts.pending.length}`);
        lines.push('');
        // `id` and `rev` are not decoration: the footer tells the Agent to write
        // selections for --approve-file, and this table is where it reads them.
        // A markdown rendering that dropped them would be cheaper per token and
        // useless for the step that follows.
        lines.push('| # | ID | Rev | Source | Body | Verified | Round | Title |');
        lines.push('|---|----|-----|--------|------|----------|-------|-------|');
        facts.pending.forEach((fact, index) => {
            lines.push(`| ${index} | ${fact.id} | ${fact.revision} | ${fact.domain || '-'} | ${fact.contentLength} | ${fact.verified ? '✓' : '✗'} | ${fact.round ?? '-'} | ${fact.title || fact.url} |`);
        });
        lines.push('');
    }

    return lines.join('\n');
}

function formatStrategyAsMarkdown(data: any): string {
    const lines: string[] = [];
    lines.push('## Search Strategy Info');
    lines.push('');
    lines.push(`**Current Stage:** ${data.currentStage}`);
    lines.push(`**Round:** ${data.roundNumber}`);
    lines.push(`**Growth Rate:** ${data.growthRate.toFixed(2)}`);
    lines.push('');
    lines.push(`**Recommended Engines:** ${data.recommendedEngines?.join(', ') || '-'}`);
    lines.push(`**Recommended Categories:** ${data.recommendedCategories?.join(', ') || '-'}`);
    if (data.transitionReason) {
        lines.push('');
        lines.push(`**Transition Reason:** ${data.transitionReason}`);
    }
    lines.push('');
    return lines.join('\n');
}

function formatSessionReportAsMarkdown(data: any): string {
    const lines: string[] = [];
    lines.push('## Session Report');
    lines.push('');

    // What the session has gathered. The per-round view lives in `dg coverage`
    // and the pending list in `dg --quality`; repeating them here would make
    // three places to keep in step.
    const p = data.pending;
    lines.push(`### Gathered: ${p.total} results from ${p.sources} sources`);
    lines.push(`- With an extracted body: ${p.extracted}`);
    lines.push(`- Awaiting extraction: ${p.unextracted}`);
    lines.push(`- Awaiting approval: ${p.pending.length}`);
    lines.push('');

    // Strategy
    const s = data.strategy;
    lines.push(`### Strategy: ${s.currentStage}`);
    lines.push(`- Round: ${s.roundNumber}`);
    lines.push(`- Growth Rate: ${s.growthRate.toFixed(2)}`);
    lines.push(`- Engines: ${s.recommendedEngines.join(', ')}`);
    lines.push(`- Categories: ${s.recommendedCategories.join(', ')}`);
    if (s.transitionReason) lines.push(`- Transition: ${s.transitionReason}`);
    lines.push('');

    // Top entities
    if (data.suggestions.topEntities?.length) {
        lines.push('### Top Entities');
        lines.push('');
        for (const e of data.suggestions.topEntities.slice(0, 5)) {
            lines.push(`- ${e.label} (degree: ${e.degree}, freq: ${e.frequency})`);
        }
        lines.push('');
    }

    lines.push('For what each round looked at, run `dg coverage <session>`.');
    lines.push('');

    return lines.join('\n');
}

const EXTERNAL_PROVIDERS = [...KEYED_PROVIDERS, 'parallel'] as const;
type ExternalProvider = typeof EXTERNAL_PROVIDERS[number];

/**
 * Search providers reachable through `--engines` magic words. Each is selected
 * by placing its name in the engine list; every other name goes to SearXNG.
 */
const PROVIDER_IMPLS: Record<ExternalProvider, {
    /** Hard ceiling the provider's API enforces on result count. */
    maxResults: number;
    search: (query: string, limit: number, params: NativeParams) => Promise<SearchResponse>;
}> = {
    ollama: {
        maxResults: OLLAMA_MAX_RESULTS,
        search: (query, limit) => new OllamaService({ apiKey: config.ollamaApiKey }).search({ query, limit }),
    },
    deepseek: {
        maxResults: DEEPSEEK_MAX_RESULTS,
        search: (query, limit) => new DeepSeekService({ apiKey: config.deepseekApiKey }).search({ query, limit }),
    },
    exa: { maxResults: searchLimits.exa, search: (query, limit, params) => externalSearch('exa', config.exaApiKey, query, limit, params) },
    tavily: { maxResults: searchLimits.tavily, search: (query, limit, params) => externalSearch('tavily', config.tavilyApiKey, query, limit, params) },
    firecrawl: { maxResults: searchLimits.firecrawl, search: (query, limit, params) => externalSearch('firecrawl', config.firecrawlApiKey, query, limit, params) },
    jina: { maxResults: searchLimits.jina, search: (query, limit, params) => externalSearch('jina', config.jinaApiKey, query, limit, params) },
    parallel: { maxResults: PARALLEL_MAX_RESULTS, search: (query, limit) => parallelSearch(query, limit, pkg.version, config) },
};

const hostSearchHint = 'If your Agent host offers the requested source, call its search tool. To save those results, pipe them to dg results-add <session> --kind search --tool <tool> --query "<query>" --data-stdin.';

async function configuredExternalProviders() {
    const providers: ExternalProvider[] = KEYED_PROVIDERS.filter(p => config[`${p}ApiKey`]);
    const tavilyCli = await installedTavilyStatus();
    const firecrawlCli = await installedFirecrawlStatus();
    if (!providers.includes('firecrawl') && firecrawlCli === 'authenticated') providers.push('firecrawl');
    if (!providers.includes('tavily') && (tavilyCli === 'authenticated' || tavilyCli === 'keyless')) providers.push('tavily');
    if (!config.allowedEngines.length || config.allowedEngines.includes('parallel')) providers.push('parallel');
    const details = EXTERNAL_PROVIDERS.map(provider => ({
        provider, configured: providers.includes(provider), access: providers.includes(provider) ? 'unverified' as const : 'not_configured' as const,
        ...(provider === 'tavily' ? { cliStatus: tavilyCli } : provider === 'firecrawl' ? { cliStatus: firecrawlCli } : {}),
    }));
    return { providers, tavilyCli, details };
}

/**
 * A request the provider answered with fewer results than asked for, because
 * its own API caps the count.
 *
 * This is a fact about the request, not a judgement about the results: the
 * ceiling belongs to the upstream and nothing here can raise it. Saying it is
 * the only difference between "your `-l 20` was honoured" and "you got 10 and
 * were never told", which used to be indistinguishable in the output.
 */
interface LimitNote {
    provider: ExternalProvider;
    requested: number;
    applied: number;
}

type SearchAttempt = { provider: string; query: string; mapped?: FilterKey[] } & (
    | { status: 'ok'; response: SearchResponse }
    | { status: 'error'; error: unknown }
);

function summarizeAttempts(attempts: SearchAttempt[], returnedKeys: Set<string>) {
    return attempts.map(attempt => attempt.status === 'ok' ? {
        query: attempt.query, provider: attempt.provider, status: 'ok' as const, received: attempt.response.results.length,
        ...(attempt.response.paginationError && { paginationError: attempt.response.paginationError }),
        returned: new Set(attempt.response.results.map(result => resultUrlKey(result)).filter(key => returnedKeys.has(key))).size,
    } : {
        query: attempt.query, provider: attempt.provider, status: 'error' as const, received: 0, returned: 0,
        error: attempt.error instanceof SearchError ? attempt.error.code : 'SEARCH_FAILED',
        retryable: attempt.error instanceof SearchError ? attempt.error.retryable : false,
    });
}

interface ProviderSearchPlan {
    tavilyCli: boolean;
    firecrawlCli: boolean;
    /** Selected providers available to the CLI, in a stable order. */
    usable: ExternalProvider[];
    /** Providers named in `--engines` that the caller cannot reach. */
    unconfigured: ExternalProvider[];
    /** Engine names left for SearXNG once the magic words are removed. */
    sxngEngines: string[];
}

function planProviderSearch(engines: string[], tavilyCli = false, firecrawlCli = false): ProviderSearchPlan {
    const selected = EXTERNAL_PROVIDERS.filter(p => engines.includes(p));
    const usable = selected.filter(p => p === 'parallel' || config[`${p}ApiKey`] || (p === 'tavily' && tavilyCli) || (p === 'firecrawl' && firecrawlCli));
    return {
        tavilyCli, firecrawlCli,
        usable,
        unconfigured: selected.filter(p => !usable.includes(p)),
        sxngEngines: engines.filter(e => !EXTERNAL_PROVIDERS.includes(e as ExternalProvider)),
    };
}

/**
 * Run every provider the plan selects for one query. SearXNG is queried unless
 * a configured provider fully covers the request, which keeps a lone
 * `-e ollama` from also hitting SearXNG. The SearXNG response is returned
 * separately because it owns the envelope metadata when it participates.
 */
async function searchOneQuery(
    service: SearXNGService,
    plan: ProviderSearchPlan,
    searchOptions: SearchOptions,
    limit: number
): Promise<{ providerResponses: SearchResponse[]; sxngResponse: SearchResponse | null; limitNotes: LimitNote[]; attempts: SearchAttempt[] }> {
    if (plan.usable.length === 0 || plan.sxngEngines.length > 0) assertSearXNGConfig();
    const providerResponses: SearchResponse[] = [];
    const attempts: SearchAttempt[] = [];
    const limitNotes: LimitNote[] = [];
    for (const provider of plan.usable) {
        const { params, forwarded } = provider === 'parallel' ? { params: {}, forwarded: [] } : directFilters(provider, searchOptions);
        const started = Date.now();
        feedbackLog('provider', 'start', { provider });
        try {
            const response = provider === 'tavily' && plan.tavilyCli
                ? await installedTavilySearch(searchOptions.query, limit, params)
                : provider === 'firecrawl' && plan.firecrawlCli ? await installedFirecrawlSearch(searchOptions.query, limit, params)
                : await PROVIDER_IMPLS[provider].search(searchOptions.query, limit, params);
            feedbackLog('provider', 'ok', { provider, durationMs: Date.now() - started, count: response.results.length });
            // The provider caps the count itself, so compare against its ceiling
            // rather than against what came back: a provider may also return
            // fewer results than the ceiling for reasons of its own, and that is
            // not a downgrade this invocation caused.
            const applied = PROVIDER_IMPLS[provider].maxResults;
            if (limit > applied) limitNotes.push({ provider, requested: limit, applied });
            providerResponses.push(response);
            attempts.push({ provider, query: searchOptions.query, mapped: forwarded, status: 'ok', response });
        } catch (error) {
            feedbackLog('provider', 'error', { provider, durationMs: Date.now() - started, error: feedbackError(error) });
            attempts.push({ provider, query: searchOptions.query, mapped: forwarded, status: 'error', error });
        }
    }

    let sxngResponse: SearchResponse | null = null;
    if (plan.usable.length === 0 || plan.sxngEngines.length > 0) {
        const started = Date.now();
        feedbackLog('provider', 'start', { provider: 'searxng' });
        try {
            sxngResponse = await service.search({
                ...searchOptions,
                engines: plan.sxngEngines.length > 0 ? plan.sxngEngines : searchOptions.engines,
            });
            feedbackLog('provider', 'ok', { provider: 'searxng', durationMs: Date.now() - started, count: sxngResponse.results.length });
            attempts.push({ provider: 'searxng', query: searchOptions.query, status: 'ok', response: sxngResponse });
        } catch (error) {
            feedbackLog('provider', 'error', { provider: 'searxng', durationMs: Date.now() - started, error: feedbackError(error) });
            attempts.push({ provider: 'searxng', query: searchOptions.query, status: 'error', error });
        }
    }

    return { providerResponses, sxngResponse, limitNotes, attempts };
}

/** Attribute a result to the tool that produced it, for session origin records. */
function originTool(engine: string): string {
    return EXTERNAL_PROVIDERS.includes(engine as ExternalProvider) ? engine : 'digdig';
}

async function runSearchInner(
    service: SearXNGService,
    options: {
        query?: string;
        queries?: string[];
        engines?: string[];
        categories?: string[];
        limit?: number;
        page?: number;
        language?: string;
        timeRange?: string;
        format?: string;
        session?: string;
        owner?: string;
        desc?: string;
        merge?: string;
        redundancy?: 'warn' | 'adjust' | 'skip';
    }
): Promise<number> {
    feedbackLog('validation', 'start');
    if (options.limit !== undefined && (!Number.isSafeInteger(options.limit) || options.limit <= 0)) {
        feedbackLog('validation', 'error', { error: 'INVALID_LIMIT' });
        console.log(JSON.stringify(createErrorEnvelope('INVALID_LIMIT', 'Limit must be a positive safe integer'), null, 2));
        return 1;
    }
    if (options.page !== undefined && (!Number.isSafeInteger(options.page) || options.page <= 0)) {
        console.log(JSON.stringify(createErrorEnvelope('INVALID_PAGE', 'Page must be a positive safe integer'), null, 2));
        return 1;
    }
    const timeRange = options.timeRange;
    if (timeRange !== undefined && !isTimeRange(timeRange)) {
        console.log(JSON.stringify(createErrorEnvelope('INVALID_TIME_RANGE', 'Time range must be day, week, month, year or all'), null, 2));
        return 1;
    }
    const filters: SearchFilters = { timeRange, language: options.language, page: options.page, categories: options.categories };
    let queries = options.queries ? [...new Set(options.queries)] : (options.query ? [options.query] : []);

    if (queries.length === 0) {
        feedbackLog('validation', 'error', { error: 'MISSING_QUERY' });
        const envelope = createErrorEnvelope(
            'MISSING_QUERY',
            'No search query provided',
            { hint: 'Use: dg "your search query" or dg --queries "q1,q2,q3"' }
        );
        console.log(JSON.stringify(envelope, null, 2));
        return 1;
    }

    if (options.engines && options.engines.length === 0) {
        feedbackLog('validation', 'error', { error: 'INVALID_ENGINES' });
        console.log(JSON.stringify(createErrorEnvelope('INVALID_ENGINES', 'At least one engine must be specified'), null, 2));
        return 1;
    }
    const engines = options.engines ?? (config.defaultEngine ? [config.defaultEngine] : config.allowedEngines);
    if (config.allowedEngines.length > 0) {
        const invalid = engines.filter(e => !config.allowedEngines.includes(e));
        if (invalid.length > 0) {
            feedbackLog('validation', 'error', { error: 'INVALID_ENGINES' });
            const envelope = createErrorEnvelope(
                'INVALID_ENGINES',
                `Engines not allowed: ${invalid.join(', ')}`,
                { hint: `Allowed engines: ${config.allowedEngines.join(', ')}` }
            );
            console.log(JSON.stringify(envelope, null, 2));
            return 1;
        }
    }

    const tavilyStatus = engines.includes('tavily') ? await installedTavilyStatus() : 'not_installed';
    const tavilyCli = tavilyStatus === 'authenticated' || (tavilyStatus === 'keyless' && !config.tavilyApiKey);
    const firecrawlCli = engines.includes('firecrawl') && await installedFirecrawlStatus() === 'authenticated';

    // A selected provider without its API key cannot run. Failing loudly beats
    // silently answering from SearXNG, which would make the provider look active.
    if (engines.length > 0) {
        const unconfigured = planProviderSearch(engines, tavilyCli, firecrawlCli).unconfigured;
        if (unconfigured.length > 0) {
            feedbackLog('validation', 'error', { error: 'PROVIDER_NOT_CONFIGURED' });
            const directHints = unconfigured.map(provider => {
                const keyHint = `Run dg init or set "${provider}ApiKey" in digdig.config.json.`;
                if (provider === 'tavily') return `${keyHint} The tvly CLI is also supported.`;
                if (provider === 'firecrawl') return `${keyHint} An authenticated official firecrawl CLI is also supported.`;
                return keyHint;
            });
            const envelope = createErrorEnvelope(
                'PROVIDER_NOT_CONFIGURED',
                `Search provider unavailable to the dg CLI: ${unconfigured.join(', ')}`,
                { hint: [...directHints, hostSearchHint].join(' ') }
            );
            console.log(JSON.stringify(envelope, null, 2));
            return 1;
        }
    }

    feedbackLog('validation', 'ok', { count: queries.length });
    const limit = options.limit ?? config.defaultLimit;

    if (options.session) {
        const resolved = resolveSessionPath(options.session);
        options.session = resolved;
        initSessionDir(resolved, options.owner, options.desc, options.query);
    }

    // Pre-search redundancy check
    if (options.redundancy && options.session) {
        feedbackLog('redundancy', 'start', { count: queries.length });
        const history = loadSessionQueryHistory(options.session);
        const redundancyConfig: RedundancyConfig = {
            jaccardThreshold: config.redundancyThreshold,
            bigramThreshold: config.redundancyBigramThreshold,
            action: options.redundancy,
        };

        const adjustedQueries: string[] = [];
        const skippedQueries: string[] = [];

        for (const q of queries) {
            const result = checkQueryRedundancy(q, history, redundancyConfig);

            if (result.isRedundant) {
                if (redundancyConfig.action === 'skip') {
                    skippedQueries.push(q);
                    continue;
                } else if (redundancyConfig.action === 'adjust' && result.adjustedQuery) {
                    adjustedQueries.push(result.adjustedQuery);
                } else {
                    // warn — proceed but output warning
                    adjustedQueries.push(q);
                }

                // Output redundancy info
                if (redundancyConfig.action === 'warn' || redundancyConfig.action === 'adjust') {
                    const envelopeContent: Record<string, any> = {
                        redundancyWarning: {
                            query: q,
                            adjustedQuery: result.adjustedQuery,
                            maxSimilarity: result.maxSimilarity,
                            similarQueries: result.similarQueries,
                            action: redundancyConfig.action,
                        },
                    };

                    // Attach advice when action is warn (not adjust, since adjust modifies the query)
                    if (redundancyConfig.action === 'warn') {
                        try {
                            const graph = loadSessionGraph(options.session);
                            const stats = graphStats(graph);

                            if (stats.entities >= 3) {
                                // Graph has matured → deep graph-based advice
                                const sessionResults = loadSessionResults(options.session);
                                const analysis = getSessionAnalysis(graph, sessionResults, getPendingResults(options.session), { latestRound: loadSessionRounds(options.session) });
                                const topLabels = analysis.suggestions.topEntities
                                    .slice(0, 3)
                                    .map(e => e.label);
                                envelopeContent.advice = {
                                    type: 'graph',
                                    currentStage: analysis.strategy.currentStage,
                                    entityGrowthRate: analysis.strategy.growthRate,
                                    topEntities: topLabels,
                                    unexploredDomains: analysis.suggestions.unexploredDomains.slice(0, 3),
                                    transitionReason: analysis.strategy.transitionReason,
                                };
                            } else {
                                // Graph is still growing → statistical advice
                                const saturation = result.similarQueries.length >= 3
                                    ? 'high'
                                    : result.similarQueries.length >= 2 ? 'medium' : 'low';
                                envelopeContent.advice = {
                                    type: 'statistical',
                                    similarQueryCount: result.similarQueries.length,
                                    totalSessionQueries: history.length,
                                    saturation,
                                    suggestion: saturation === 'high'
                                        ? 'This topic appears saturated: 3+ similar queries all returned results. Consider switching to a sub-topic or a different angle.'
                                        : `Similar to ${result.similarQueries.length} past query(s) at ${(result.maxSimilarity * 100).toFixed(0)}% similarity. Proceed with search, but consider if a different facet might yield more new results.`,
                                };
                            }
                        } catch {
                            // Advice is best-effort enhancement; silence errors
                        }
                    }

                    const envelope = createSuccessEnvelope(envelopeContent);
                    console.error(JSON.stringify(envelope, null, 2));
                }
            } else {
                adjustedQueries.push(q);
            }
        }

        if (skippedQueries.length > 0 && skippedQueries.length === queries.length) {
            feedbackLog('redundancy', 'skip', { count: skippedQueries.length });
            // All queries skipped
            const envelope = createSuccessEnvelope({
                message: 'All queries skipped due to redundancy',
                skippedQueries,
            });
            console.log(JSON.stringify(envelope, null, 2));
            return 0;
        }

        feedbackLog('redundancy', 'ok', { count: adjustedQueries.length, failed: skippedQueries.length });
        // Replace queries with adjusted ones (skipped ones removed)
        queries = [...new Set(adjustedQueries)];
    }

    const attempts: SearchAttempt[] = [];
    try {
        // Read the merge file before anything writes, so a bad path cannot leave
        // half a session behind.
        let mergeResults: SearchResult[] | undefined;
        let mergeMeta: Partial<Pick<SearchResponse, 'suggestions' | 'answers'>> = {};
        if (options.merge) {
            try {
                const parsed = JSON.parse(readFileSync(options.merge, 'utf-8'));
                const payload = parsed.status === 'ok' && parsed.data ? parsed.data : parsed;
                mergeResults = (payload.results || []) as SearchResult[];
                mergeMeta = { suggestions: payload.suggestions, answers: payload.answers };
            } catch {
                console.log(JSON.stringify(createErrorEnvelope(
                    'MERGE_FILE_FAILED',
                    `Failed to read merge file: ${options.merge}`,
                    { hint: 'Ensure the file exists and contains valid search results JSON' }
                ), null, 2));
                return 1;
            }
        }

        // One invocation, N queries: the only difference from a single query is
        // how many responses land in the array.
        const plan = planProviderSearch(engines, tavilyCli, firecrawlCli);
        const responses: SearchResponse[] = [];
        // One note per provider across every query in this invocation: repeating
        // "ollama capped at 10" once per query would bury the fact in noise.
        const limitNotes: LimitNote[] = [];
        let searchRound: number | undefined;
        for (const query of queries) {
            const searchOptions: SearchOptions = {
                query,
                engines,
                ...filters,
                limit,
            };
            const { providerResponses, sxngResponse, limitNotes: notes, attempts: queryAttempts } = await searchOneQuery(service, plan, searchOptions, limit);
            attempts.push(...queryAttempts);
            if (options.session && queryAttempts.some(attempt => attempt.status === 'ok')) searchRound = recordSuccessfulQuery(options.session, query, searchRound);
            for (const note of notes) {
                if (!limitNotes.some(existing => existing.provider === note.provider)) limitNotes.push(note);
            }
            responses.push(...providerResponses);
            if (sxngResponse) responses.push(sxngResponse);
        }

        if (!responses.length) {
            const failure = attempts.find(attempt => attempt.status === 'error');
            if (failure?.status === 'error') throw failure.error;
        }

        // Snapshot before writing: history must not include this invocation's own
        // results, or every current result votes for itself a second time.
        const sessionSnapshot = options.session ? loadSessionResults(options.session) : undefined;

        const fusionStarted = Date.now();
        feedbackLog('fusion', 'start', { count: responses.length });
        const fusion = fuseResults({
            responses,
            mergeResults,
            sessionSnapshot,
            onlyCurrent: Boolean(options.session),
            limit,
            toolFor: engine => originTool(engine),
        });

        feedbackLog('fusion', 'ok', { durationMs: Date.now() - fusionStarted, count: fusion.fused.length, total: fusion.display.length });
        let sessionInfo: ReturnType<typeof appendAndInjectSessionResults> | null = null;
        if (options.session) {
            feedbackLog('session', 'start');
            sessionInfo = appendAndInjectSessionResults(options.session, fusion.display.map(result => ({
                ...result,
                // `rank` comes from the fusion, so it is not restated here.
                origins: fusion.originsByKey.get(resultUrlKey(result)),
            })), searchRound);
            feedbackLog('session', 'ok', { count: sessionInfo.added, total: sessionInfo.total });
            const pendingCount = countPendingResults(options.session);
            if (pendingCount >= 30) {
                console.error(`[session] ${pendingCount} pending results awaiting Agent review. Run --quality to list them.`);
            }
        }

        const meta = mergeEnvelopeMetadata(responses, mergeMeta);

        const outputFormat = (options.format || config.defaultFormat) as 'json' | 'md';
        const returnedKeys = new Set(fusion.display.map(result => resultUrlKey(result)));
        const providerResults = summarizeAttempts(attempts, returnedKeys);
        const displayData = {
            providerResults,
            ...searchFilterScope(filters, attempts),
            query: queries.length > 1 ? queries.join(' · ') : queries[0],
            queries,
            // The deduplicated candidate pool, not a sum of provider self-reports
            // and not the pre-dedup array length.
            totalResults: fusion.fused.length,
            results: fusion.display,
            answers: meta.answers,
            suggestions: meta.suggestions,
            unresponsiveEngines: meta.unresponsiveEngines,
            // Original request values. filterScope reports forwarding by provider.
            ...(options.timeRange ? { timeRange: options.timeRange } : {}),
            ...(options.language ? { language: options.language } : {}),
            // Absent when nothing was capped, so a request the providers could
            // honour in full keeps the exact shape it had before this field.
            ...(limitNotes.length ? { limitNotes } : {}),
            ...(sessionInfo ? { session: { dir: options.session, added: sessionInfo.added, updated: sessionInfo.updated, total: sessionInfo.total } } : {}),
        };

        if (outputFormat === 'md') {
            console.log(formatOutput(displayData, 'md'));
        } else if (outputFormat === 'json') {
            console.log(JSON.stringify(createSuccessEnvelope({
                ...displayData,
                returnedResults: fusion.display.length,
            }), null, 2));
        } else {
            console.log(formatOutput(displayData, outputFormat));
        }

        // Results are now managed by session (pending -> approved -> graph)
        // Do NOT auto-inject into graph. Use --quality --approve for Agent-controlled injection.

        return 0;
    } catch (error) {
        feedbackLog('search', 'error', { error: feedbackError(error) });
        if (error instanceof SessionStateError) {
            const partialResults = attempts.flatMap(attempt => attempt.status === 'ok' ? attempt.response.results : []);
            const details = attempts.length ? {
                providerResults: summarizeAttempts(attempts, new Set(partialResults.map(result => resultUrlKey(result)))),
                ...searchFilterScope(filters, attempts),
                partialResults, sessionWrite: 'unconfirmed',
            } : undefined;
            console.log(JSON.stringify(createErrorEnvelope(error.code, error.message, { retryable: error.code === 'SESSION_BUSY', details }), null, 2));
            return 1;
        }
        // `retryable` and the hint come from the error, not from this block.
        // They used to be the literals `true` and a SearXNG hint, which meant a
        // DeepSeek 401 was reported as retryable and blamed on a server the
        // request never touched. An unclassified error now reports neither:
        // calling it retryable is a claim this catch cannot support.
        if (error instanceof SearchError) {
            const envelope = createErrorEnvelope(error.code, error.message, {
                retryable: error.retryable,
                hint: error.code === 'CONFIG_MISSING' ? `${error.hint} ${hostSearchHint}` : error.hint,
                details: { provider: error.provider, ...(error.status === undefined ? {} : { status: error.status }), ...(attempts.length ? { providerResults: summarizeAttempts(attempts, new Set()) } : {}), ...searchFilterScope(filters, attempts) },
            });
            console.log(JSON.stringify(envelope, null, 2));
            return 1;
        }

        const envelope = createErrorEnvelope(
            'SEARCH_FAILED',
            attempts.length ? 'Search request failed' : error instanceof Error ? error.message : 'Search request failed',
            attempts.length ? { details: { providerResults: summarizeAttempts(attempts, new Set()), ...searchFilterScope(filters, attempts) } } : {},
        );
        console.log(JSON.stringify(envelope, null, 2));
        return 1;
    }
}

async function runSearch(service: SearXNGService, options: Parameters<typeof runSearchInner>[1]): Promise<number> {
    const started = Date.now();
    feedbackLog('search', 'start');
    try {
        const result = await runSearchInner(service, options);
        feedbackLog('search', result === 0 ? 'ok' : 'error', { durationMs: Date.now() - started });
        return result;
    } catch (error) {
        feedbackLog('search', 'error', { durationMs: Date.now() - started, error: feedbackError(error) });
        throw error;
    }
}

function parseLimit(value: string): number {
    return /^\d+$/.test(value) ? Number(value) : NaN;
}

function reportEmptySession(count: number): boolean {
    if (count) return false;
    console.log(JSON.stringify(createErrorEnvelope('EMPTY_SESSION', 'This session has no stored results to report on', {
        retryable: false, hint: 'Add host search results with dg results-add or run a dg search with --session before reporting on this session',
    }), null, 2));
    process.exitCode = 1;
    return true;
}

export function createProgram(argv: string[] = []): Command {
    const program = new Command();

    program.hook('preAction', (_command, action) => {
        // Extraction acquires its own session lease after validating the input.
        if (action.name() === 'extract') return;
        if (action.name() === 'session-delete' || action.name() === 'session-list') return;
        const index = action.registeredArguments.findIndex(argument => argument.name() === 'session');
        const session = index >= 0 ? action.processedArgs[index] : action.optsWithGlobals().session;
        if (typeof session === 'string' && session !== 'new') resolveSessionPath(session);
    });

    program
        .name('dg')
        .description('dg (digdig) - Web Search Tool (SearXNG, Ollama, DeepSeek)')
        .version(pkg.version)
        .argument('[query]', 'Search query')
        .option('-e, --engines <engines>', `Comma-separated list of search engines; "${EXTERNAL_PROVIDERS.join('"/"')}" route to non-SearXNG providers (Parallel MCP is keyless)`)
        .option('-c, --categories <cats>', 'Comma-separated list of categories')
        .option('-l, --limit <n>', 'Maximum number of results', parseLimit)
        .option('-p, --page <n>', 'Page number (SearXNG starts here and fetches more if needed)', parseLimit)
        .option('--lang <code>', 'Language code (e.g., en, zh, ja)')
        .option('--time <range>', 'Time range: day, week, month, year, all')
        .option('-f, --format <fmt>', 'Output format: md (default), json')
        .option('--queries <queries...>', 'Multi-query with RRF fusion (comma- or space-separated)')
        .option('--merge <file>', 'Merge new results with previous search JSON')
        .option('--session <dir|new>', 'Session dir, or "new" to auto-create')
        .option('--owner <name>', 'Session owner')
        .option('--desc <text>', 'Session description')
        .option('--redundancy <action>', 'Query redundancy check: warn | adjust | skip')
        .option('--quality', 'List pending results with what the session has gathered, as counted facts')
        .option('--approve-file <path>', 'UTF-8 approval JSON array under this session agent-inputs directory')
        .option('--skip-file <path>', 'UTF-8 skip JSON array under this session agent-inputs directory')
        .option('--unskip-file <path>', 'UTF-8 restore JSON array under this session agent-inputs directory')
        .option('--approve-stdin', 'Read the approval array from stdin')
        .option('--skip-stdin', 'Read the skip array from stdin')
        .option('--unskip-stdin', 'Read the restore array from stdin')
        .option('--health', 'Check the SearXNG backend health (Ollama/DeepSeek have no health endpoint)')
        .option('--engines-list', 'List CLI search engines and provider configuration')
        .option('--categories-list', 'List available categories')
        .allowUnknownOption(false);

    program
        .command('init')
        .description('Interactive configuration setup')
        .action(async () => {
            const code = await initConfig();
            process.exitCode = code;
        });

    program
        .command('extract')
        .description('Extract article content from URLs or session results')
        .option('--urls <url1,url2>', 'URLs to extract content from')
        .option('--session <dir>', 'Extract from session results and merge content back')
        .option('--obscura', 'Use Obscura as fallback for JS-heavy pages')
        .option('--obscura-path <path>', 'Path to Obscura binary')
        .option('--obscura-dump <format>', 'Obscura dump format: html, markdown', 'html')
        .option('--jina', 'Use Jina Reader (r.jina.ai); requires explicit --urls')
        .action(async (opts, command) => {
            const extractor = new ContentExtractor({
                obscura: opts.obscura ?? false,
                obscuraPath: opts.obscuraPath,
                obscuraDumpFormat: opts.obscuraDump === 'markdown' ? 'markdown' : 'html',
                jina: opts.jina ?? false,
                jinaApiKey: config.jinaApiKey,
                useInstalledTavily: true,
                useInstalledFirecrawl: true,
                externalKeys: {
                    exa: config.exaApiKey, tavily: config.tavilyApiKey,
                    firecrawl: config.firecrawlApiKey,
                    ollama: config.ollamaApiKey,
                    deepseek: config.deepseekApiKey,
                },
            });
            const extractOptions: ExtractOptions = {
                urls: opts.urls?.split(',').map((u: string) => u.trim()).filter(Boolean),
                // Commander resolves a duplicated root/subcommand option on the parent.
                session: opts.session ?? command.parent?.opts().session,
                jina: opts.jina ?? false,
                obscura: opts.obscura ?? false,
            };
            const code = await runExtract(extractor, extractOptions);
            process.exitCode = code;
        });

    program
        .command('graph-add')
        .argument('<session>', 'Session directory or name')
        .description('Add semantic entities/edges supported by approved extracted result IDs.')
        .option('--data-file <path>', 'UTF-8 JSON under this session agent-inputs directory')
        .option('--data-stdin', 'Read the same JSON from stdin instead of a file')
        .action(async (session, opts) => {
            const code = await runGraphAdd({
                session,
                dataFile: opts.dataFile,
                dataStdin: opts.dataStdin ?? false,
            });
            process.exitCode = code;
        });

    program
        .command('results-add')
        .argument('<session>', 'Session directory or name')
        .description('Import external search records or extracted bodies into a session')
        .requiredOption('--kind <kind>', 'Import kind: search or extracted')
        .option('--data-file <path>', 'UTF-8 JSON under this session agent-inputs directory')
        .option('--data-stdin', 'Read the same JSON from stdin instead of a file')
        .option('--query <query>', 'Discovery query (may instead be supplied per item)')
        .option('--tool <tool>', 'Origin tool (may instead be supplied per item)')
        .addHelpText('after', `
Examples:
  dg results-add my-session --kind search --tool exa --query "async runtime" --data-file .digdig/sessions/my-session/agent-inputs/results.json
  dg results-add my-session --kind extracted --data-stdin < results.json

Search imports await extraction; extracted imports await approval.`)
        .action(async (session, opts) => {
            const code = await runResultsAdd({
                session,
                kind: opts.kind,
                dataFile: opts.dataFile,
                dataStdin: opts.dataStdin ?? false,
                query: opts.query,
                tool: opts.tool,
            });
            process.exitCode = code;
        });

    program
        .command('results-pending')
        .argument('<session>', 'Session directory or name')
        .description('List candidates awaiting extraction as JSON')
        .option('--limit <n>', 'Maximum candidates to display (default: 20)', parseLimit)
        .action((session, opts, command) => {
            process.exitCode = runResultsPending(session, opts.limit ?? command.parent?.opts().limit ?? 20);
        });

    program
        .command('doc-index')
        .argument('<path>', 'Document path to index')
        .description('Index local documents for BM25 search')
        .option('-t, --type <exts>', 'File extensions (comma-separated)', 'md,txt')
        .addHelpText('after', `
Examples:
  dg doc-index ./docs
  dg doc-index --type md,txt ~/notes`)
        .action(async (path, opts) => {
            const code = await runDocIndex({
                path,
                extensions: opts.type?.split(',').map((e: string) => e.trim()).filter(Boolean),
            });
            process.exitCode = code;
        });

    program
        .command('doc-search')
        .argument('<session>', 'Session directory or name')
        .argument('<query>', 'Search query')
        .description('Search local documents and inject results into session')
        .requiredOption('--path <path>', 'Document path to search')
        .option('-k, --top <n>', 'Top-K results', val => parseInt(val, 10), 10)
        .option('--boost <field:w,...>', 'Field weights (e.g. title:3,headings:2,content:1)', 'title:3,headings:2,content:1')
        .addHelpText('after', `
Examples:
  dg doc-search my-session "async" --path ./docs
  dg doc-search my-session -k 5 "deploy" --path ~/notes`)
        .action(async (session, query, opts) => {
            const code = await runDocSearch({
                session,
                query,
                path: opts.path,
                topK: opts.top,
                boost: opts.boost,
            });
            process.exitCode = code;
        });

    program
        .command('session-list')
        .description('List all sessions')
        .action(async () => {
            const code = await runSessionList();
            process.exitCode = code;
        });

    program
        .command('session-delete')
        .argument('[names]', 'Comma-separated session names to delete')
        .option('--older <h>', 'Delete sessions older than N hours')
        .action(async (names, opts) => {
            const nameList = (names || '').split(',').map((n: string) => n.trim()).filter(Boolean);
            const code = await runSessionDelete(nameList, opts.older);
            process.exitCode = code;
        });

    program
        .command('graph-obfuscate')
        .argument('<path>', 'Graph file or session name')
        .description('List obfuscation candidates or apply fallback rules (experimental)')
        .option('--list', 'List entities needing obfuscation (default)')
        .option('--fallback-rules', 'Apply simple rule-based obfuscation (experimental)')
        .option('--skip-types <t1,t2>', 'Entity types to skip')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .addHelpText('after', `
Examples:
  dg graph-obfuscate my-session --list
  dg graph-obfuscate my-session --fallback-rules --format md

Note: --fallback-rules is experimental and may produce low-quality obfuscation labels.
Recommended workflow: use --list to get candidates, then have an LLM generate obfuscated labels,
and write them back via graph-add.`)
        .action(async (path, opts, command) => {
            const code = await runGraphObfuscateCommand({
                graphFile: path,
                list: opts.list ?? !opts.fallbackRules,
                fallbackRules: opts.fallbackRules ?? false,
                format: command.optsWithGlobals().format === 'md' ? 'md' : 'json',
                skipEntityTypes: opts.skipTypes?.split(',').map((t: string) => t.trim()).filter(Boolean),
            });
            process.exitCode = code;
        });

    program
        .command('graph-preprocess')
        .argument('<session>', 'Session directory or name')
        .description('Preprocess session data: co-occurrence, term frequencies, entity context, and result provenance')
        .option('--top <n>', 'Top N terms to return', val => parseInt(val, 10), 30)
        .option('--co-occurrence-threshold <n>', 'Min co-occurrence count', val => parseInt(val, 10), 2)
        .option('--max-terms <n>', 'Max terms for co-occurrence matrix', val => parseInt(val, 10), 50)
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .addHelpText('after', `
Examples:
  dg graph-preprocess my-session
  dg graph-preprocess my-session --top 50 --format md`)
        .action(async (session, opts, command) => {
            const sessionDir = resolveSessionPath(session);
            if (reportEmptySession(loadSessionResults(sessionDir).length)) return;
            const result = graphPreprocess(sessionDir, {
                top: opts.top,
                coOccurrenceThreshold: opts.coOccurrenceThreshold,
                maxTermsForCoOccurrence: opts.maxTerms,
            });
            if (command.optsWithGlobals().format === 'md') {
                console.log(formatPreprocessAsMarkdown(result));
            } else {
                console.log(JSON.stringify(createSuccessEnvelope(result), null, 2));
            }
            process.exitCode = 0;
        });

    program
        .command('coverage')
        .argument('<session>', 'Session directory or name')
        .description('Report what the session has looked at, as counted facts (rounds, queries, repetition, distinctive terms)')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .addHelpText('after', `
Reports what has been searched and what came back, without deciding what it means.
Reads session results, so it works before any result has been approved.

Examples:
  dg coverage my-session
  dg coverage my-session --format md`)
        .action(async (session, opts, command: Command) => {
            const code = await runCoverage({
                session,
                format: command.optsWithGlobals().format === 'md' ? 'md' : 'json',
            });
            process.exitCode = code;
        });

    program
        .command('graph-pending')
        .argument('<session>', 'Session directory or name')
        .description('List semantic graph facts awaiting source reconfirmation')
        .action((session: string) => {
            console.log(JSON.stringify(createSuccessEnvelope(listPendingGraph(resolveSessionPath(session))), null, 2));
            process.exitCode = 0;
        });

    program

    program
        .command('strategy-info')
        .argument('<session>', 'Session directory or name')
        .description('Output current search stage recommendation (broad vs targeted)')
        .option('--broad-rounds <n>', 'Rounds before transition check', val => parseInt(val, 10), 2)
        .option('--transition-threshold <n>', 'Growth rate threshold for stage transition', parseFloat, 0.2)
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .addHelpText('after', `
Examples:
  dg strategy-info my-session
  dg strategy-info my-session --format md`)
        .action(async (session, opts, command) => {
            const sessionDir = resolveSessionPath(session);
            const graph = loadSessionGraph(sessionDir);

            const info = getStrategyInfo(graph, {
                broadRounds: opts.broadRounds,
                transitionThreshold: opts.transitionThreshold,
            }, loadSessionRounds(sessionDir));

            if (command.optsWithGlobals().format === 'md') {
                console.log(formatStrategyAsMarkdown(info));
            } else {
                console.log(JSON.stringify(createSuccessEnvelope(info), null, 2));
            }
            process.exitCode = 0;
        });

    program
        .command('session-report')
        .argument('<session>', 'Session directory or name')
        .description('Show what the session has gathered and how far the search has moved')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .addHelpText('after', `
Examples:
  dg session-report my-session
  dg session-report my-session --format md`)
        .action(async (session, opts, command) => {
            const sessionDir = resolveSessionPath(session);
            const results = loadSessionResults(sessionDir);
            if (reportEmptySession(results.length)) return;
            const graph = loadSessionGraph(sessionDir);

            const analysis = getSessionAnalysis(graph, results, getPendingResults(sessionDir), { latestRound: loadSessionRounds(sessionDir) });

            if (command.optsWithGlobals().format === 'md') {
                console.log(formatSessionReportAsMarkdown(analysis));
            } else {
                console.log(JSON.stringify(createSuccessEnvelope(analysis), null, 2));
            }
            process.exitCode = 0;
        });

    program
        .command('graph-explore')
        .argument('<session>', 'Session directory or name')
        .description('List all relations around a seed entity (Agent graph navigation)')
        .requiredOption('--seed <entity>', 'Seed entity ID or label to explore')
        .option('-f, --format <fmt>', 'Output format: md (default), json')
        .addHelpText('after', `
Examples:
  dg graph-explore my-session --seed "tokio"
  dg graph-explore my-session --seed "tokio" --format json

See also: graph-drill, graph-search`)
        .action(async (session, opts, command) => {
            const code = await runGraphExplore({
                session,
                seed: opts.seed,
                format: command.optsWithGlobals().format === 'json' ? 'json' : 'md',
            });
            process.exitCode = code;
        });

    program
        .command('graph-drill')
        .argument('<session>', 'Session directory or name')
        .description('Follow specific relations from an entity (Agent graph navigation)')
        .requiredOption('--seed <entity>', 'Seed entity ID or label')
        .requiredOption('--relations <list>', 'Comma-separated relation types to follow')
        .option('-f, --format <fmt>', 'Output format: md (default), json')
        .addHelpText('after', `
Examples:
  dg graph-drill my-session --seed "tokio" --relations "alternative_to"
  dg graph-drill my-session --seed "tokio" --relations "alternative_to,depends_on" --format json

See also: graph-explore`)
        .action(async (session, opts, command) => {
            const code = await runGraphDrill({
                session,
                seed: opts.seed,
                relations: opts.relations.split(',').map((r: string) => r.trim()).filter(Boolean),
                format: command.optsWithGlobals().format === 'json' ? 'json' : 'md',
            });
            process.exitCode = code;
        });

    program
        .command('graph-traverse')
        .argument('<session>', 'Session directory or name')
        .description('Traverse a reasoning path by path node ID (requires path nodes from graph-preprocess)')
        .requiredOption('--path <path-id>', 'Path node ID (e.g. p:chain_001)')
        .option('-f, --format <fmt>', 'Output format: md (default), json')
        .addHelpText('after', `
Examples:
  dg graph-traverse my-session --path "p:chain_001"
  dg graph-traverse my-session --path "p:chain_001" --format json

Note: Path nodes are created by graph-preprocess. If no paths exist,
the command will list available path node IDs.`)
        .action(async (session, opts, command) => {
            const code = await runGraphTraverse({
                session,
                pathId: opts.path,
                format: command.optsWithGlobals().format === 'json' ? 'json' : 'md',
            });
            process.exitCode = code;
        });

    program
        .command('graph-search')
        .argument('<session>', 'Session directory or name')
        .description('Keyword search across entity labels (discover entities before exploring)')
        .requiredOption('--keyword <term>', 'Search keyword')
        .option('-l, --limit <n>', 'Max results', parseLimit, 10)
        .option('-f, --format <fmt>', 'Output format: md (default), json')
        .addHelpText('after', `
Examples:
  dg graph-search my-session --keyword "async"
  dg graph-search my-session --keyword "tokio" --limit 5 --format json

See also: graph-explore (for viewing relations of a known entity)`)
        .action(async (session, opts, command) => {
            const limit = command.parent?.getOptionValueSource('limit') === 'cli' ? command.parent.opts().limit : opts.limit;
            if (!Number.isSafeInteger(limit) || limit <= 0) {
                console.log(JSON.stringify(createErrorEnvelope('INVALID_LIMIT', 'Limit must be a positive safe integer'), null, 2));
                process.exitCode = 1;
                return;
            }
            const code = await runGraphSearch({
                session,
                keyword: opts.keyword,
                limit,
                format: command.optsWithGlobals().format === 'json' ? 'json' : 'md',
            });
            process.exitCode = code;
        });

    // ── Claim commands ──────────────────────────────────────────

    program
        .command('claim-add')
        .argument('<session>', 'Session directory or name')
        .description('Add claims (single or batch) with auto evidence-search')
        .option('--claim-file <path>', 'UTF-8 JSON file with one claim')
        .option('--claims-file <path>', 'UTF-8 JSON file with a claim array')
        .option('--claim-stdin', 'Read one claim from stdin')
        .option('--claims-stdin', 'Read a claim array from stdin')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .addHelpText('after', `
Examples:
  dg claim-add my-session --claim-file .digdig/sessions/my-session/agent-inputs/claim.json
  dg claim-add my-session --claims-file .digdig/sessions/my-session/agent-inputs/claims.json
  dg claim-add my-session --claims-stdin < claims.json`)
        .action(async (session, opts, command) => {
            const code = await runClaimAdd(session, {
                claimFile: opts.claimFile,
                claimsFile: opts.claimsFile,
                claimStdin: opts.claimStdin ?? false,
                claimsStdin: opts.claimsStdin ?? false,
                format: command.optsWithGlobals().format,
            });
            process.exitCode = code;
        });

    program
        .command('claim-list')
        .argument('<session>', 'Session directory or name')
        .description('List claims')
        .option('--status <status>', 'Filter by status: pending, verifying, reviewed')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .action(async (session, opts, command) => {
            const code = await runClaimList(session, {
                status: opts.status,
                format: command.optsWithGlobals().format,
            });
            process.exitCode = code;
        });

    program
        .command('evidence-search')
        .argument('<session>', 'Session directory or name')
        .description('Search candidate evidence for a claim (read-only)')
        .requiredOption('--claim-id <id>', 'Claim ID')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .action(async (session, opts, command) => {
            const code = await runEvidenceSearch(session, {
                claimId: opts.claimId,
                format: command.optsWithGlobals().format,
            });
            process.exitCode = code;
        });

    program
        .command('evidence-verify')
        .argument('<session>', 'Session directory or name')
        .description('Confirm evidence + submit stance + optional auto-policy')
        .requiredOption('--claim-id <id>', 'Claim ID')
        .option('--evidence-file <path>', 'UTF-8 JSON file with evidence object under this session agent-inputs directory')
        .option('--evidence-stdin', 'Read the same JSON from stdin instead of a file')
        .requiredOption('--stance <s>', 'Stance: support, refute, insufficient')
        .requiredOption('--reason <text>', 'Judgement rationale')
        .option('--confidence <n>', 'Confidence 0-1')
        .option('--complete', 'Auto-trigger policy aggregation after this evidence')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .action(async (session, opts, command) => {
            const code = await runEvidenceVerify(session, {
                claimId: opts.claimId,
                evidenceFile: opts.evidenceFile,
                evidenceStdin: opts.evidenceStdin ?? false,
                stance: opts.stance,
                reason: opts.reason,
                confidence: opts.confidence === undefined ? undefined : (opts.confidence.trim() ? Number(opts.confidence) : NaN),
                complete: opts.complete ?? false,
                format: command.optsWithGlobals().format,
            });
            process.exitCode = code;
        });

    program
        .command('evidence-list')
        .argument('<session>', 'Session directory or name')
        .description('List evidence for a claim')
        .requiredOption('--claim-id <id>', 'Claim ID')
        .option('--include-invalid', 'Include evidence awaiting review or relocation')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .action(async (session, opts, command) => {
            const code = await runEvidenceList(session, {
                claimId: opts.claimId,
                includeInvalid: opts.includeInvalid,
                format: command.optsWithGlobals().format,
            });
            process.exitCode = code;
        });

    program
        .command('verdict-list')
        .argument('<session>', 'Session directory or name')
        .description('List verdicts for a claim')
        .requiredOption('--claim-id <id>', 'Claim ID')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .action(async (session, opts, command) => {
            const code = await runVerdictList(session, {
                claimId: opts.claimId,
                format: command.optsWithGlobals().format,
            });
            process.exitCode = code;
        });

    program
        .command('source-relations')
        .argument('<session>', 'Session directory or name')
        .description('List or record source independence judgments')
        .requiredOption('--claim-id <id>', 'Claim ID')
        .option('--data-file <path>', 'Judgment or revocation JSON in agent-inputs')
        .option('--data-stdin', 'Read the same JSON from stdin instead of a file')
        .action(async (session, opts) => { process.exitCode = await runSourceRelations(session, { claimId: opts.claimId, dataFile: opts.dataFile, dataStdin: opts.dataStdin ?? false }); });

    program
        .command('policy-aggregate')
        .argument('<session>', 'Session directory or name')
        .description('Run policy aggregation (manual, or auto via evidence-verify --complete)')
        .option('--claim-id <id>', 'Aggregate only a specific claim')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .action(async (session, opts, command) => {
            const code = await runPolicyAggregate(session, {
                claimId: opts.claimId,
                format: command.optsWithGlobals().format,
            });
            process.exitCode = code;
        });

    program
        .command('review-list')
        .argument('<session>', 'Session directory or name')
        .description('List reviews')
        .option('--status <status>', 'Filter: approved, needsReview, rejected')
        .option('-f, --format <fmt>', 'Output format: json (default), md')
        .action(async (session, opts, command) => {
            const code = await runReviewList(session, {
                status: opts.status,
                format: command.optsWithGlobals().format,
            });
            process.exitCode = code;
        });

    return program;
}

function printConfigError(error: unknown): boolean {
    if (!(error instanceof SearchError) || error.code !== 'CONFIG_MISSING') return false;
    console.log(JSON.stringify(createErrorEnvelope(error.code, error.message, { retryable: error.retryable, hint: error.hint }), null, 2));
    process.exitCode = 1;
    return true;
}

export async function runCli(args: string[], service: SearXNGService): Promise<number | null> {
    return withSessionContext(() => runCliProtected(args, service));
}

async function runCliProtected(args: string[], service: SearXNGService): Promise<number | null> {
    const program = createProgram(args);

    // Custom action for default command (search)
    // Commander passes the [query] argument as first param, then opts
    program.action(async (query, opts) => {
        const queryString = query || '';

        if (opts.version) {
            console.log(program.version());
            process.exitCode = 0;
            return;
        }

        if (opts.health) {
            let health;
            try {
                health = await service.healthCheck();
            } catch (error) {
                if (printConfigError(error)) return;
                throw error;
            }
            const envelope = health.status === 'healthy'
                ? createSuccessEnvelope(health)
                : createErrorEnvelope(
                    'HEALTH_CHECK_FAILED',
                    health.error || 'SearXNG server is not responding',
                    { hint: `Check if SearXNG is running at ${config.baseUrl}` }
                );
            console.log(JSON.stringify(envelope, null, 2));
            process.exitCode = health.status === 'healthy' ? 0 : 1;
            return;
        }

        if (opts.quality) {
            if (!opts.session) {
                const envelope = createErrorEnvelope(
                    'QUALITY_NO_SESSION',
                    '--quality requires --session',
                    { hint: 'Use: dg --session <name> --quality' }
                );
                console.log(JSON.stringify(envelope, null, 2));
                process.exitCode = 1;
                return;
            }
            const sessionDir = resolveSessionPath(opts.session);
            const sessionResults = loadSessionResults(sessionDir);
            const approving = Boolean(opts.approveFile || opts.approveStdin);
            const changingSkip = Boolean(opts.skipFile || opts.skipStdin || opts.unskipFile || opts.unskipStdin);
            if (!approving && !changingSkip && reportEmptySession(sessionResults.length)) return;
            const sessionGraph = loadSessionGraph(sessionDir);

            const readSelections = (option: string, file: string | undefined, stdin?: boolean): Array<{ id: string; revision: number }> | undefined => {
                const input = readSessionJsonInput(sessionDir, [
                    { option, value: file, file: true },
                    { option: `${option.slice(0, -'-file'.length)}-stdin`, stdin },
                ]);
                if (!input.ok || !Array.isArray(input.value) || !input.value.every(item => typeof item === 'object' && item !== null && typeof item.id === 'string' && Number.isSafeInteger(item.revision))) {
                    console.log(JSON.stringify(createErrorEnvelope(
                        input.ok ? 'INVALID_APPROVAL_SELECTION' : input.code,
                        input.ok ? `${option} must contain an array of {id, revision}` : input.message,
                    ), null, 2));
                    return undefined;
                }
                return input.value as Array<{ id: string; revision: number }>;
            };

            const applySkip = (option: string, file: string | undefined, stdin: boolean, skipped: boolean): boolean => {
                const selections = readSelections(option, file, stdin);
                if (!selections) return false;
                const result = setSkipped(sessionDir, selections, skipped);
                if (result.error) {
                    console.log(JSON.stringify(createErrorEnvelope(result.error.code, result.error.message, { details: { error: result.error } }), null, 2));
                    return false;
                }
                console.log(JSON.stringify(createSuccessEnvelope({ changed: result.changed, skipped, results: result.results.map(item => ({ id: item.id, revision: item.revision, skippedAt: item.skippedAt })) }), null, 2));
                return true;
            };

            if (changingSkip) {
                if ((opts.skipFile || opts.skipStdin) && (opts.unskipFile || opts.unskipStdin)) {
                    console.log(JSON.stringify(createErrorEnvelope('MULTIPLE_SKIP_ACTIONS', 'Use only one of --skip-file, --skip-stdin, --unskip-file or --unskip-stdin'), null, 2));
                    process.exitCode = 1;
                    return;
                }
                const skipping = Boolean(opts.skipFile || opts.skipStdin);
                const option = skipping ? '--skip-file' : '--unskip-file';
                process.exitCode = applySkip(option, opts.skipFile ?? opts.unskipFile, skipping ? opts.skipStdin : opts.unskipStdin, skipping) ? 0 : 1;
                return;
            }

            if (approving) {
                const selections = readSelections('--approve-file', opts.approveFile, opts.approveStdin);
                if (!selections) {
                    process.exitCode = 1;
                    return;
                }
                const selectedResults = selections
                    .map(selection => sessionResults.find(result => result.id === selection.id))
                    .filter((result): result is typeof sessionResults[number] => Boolean(result))
                    .map(result => describeResult(result));
                const { approval, injectInfo } = approveAndInjectResults(sessionDir, selections);

                if (approval.error) {
                    const facts = buildPendingReport(sessionResults, getPendingResults(sessionDir));
                    console.log(JSON.stringify(createErrorEnvelope(
                        approval.error.code,
                        approval.error.message,
                        {
                            details: { facts, selectedResults, error: approval.error },
                            hint: 'Run dg extract --session <session> for unverified results, then review and approve again.',
                        }
                    ), null, 2));
                    process.exitCode = 1;
                    return;
                }

                console.log(JSON.stringify(createSuccessEnvelope({
                    approved: approval.approved,
                    total: approval.total,
                    totalPending: approval.totalPending,
                    nodesAdded: injectInfo.nodesAdded,
                    edgesAdded: injectInfo.edgesAdded,
                    selectedResults,
                    message: `Approved ${approval.approved} results, injected into graph (+${injectInfo.nodesAdded} nodes, +${injectInfo.edgesAdded} edges)`,
                }), null, 2));
                process.exitCode = 0;
                return;
            }

            const pending = getPendingResults(sessionDir);
            const facts = buildPendingReport(sessionResults, pending);
            if (pending.length === 0) {
                // Nothing to approve: the counts still describe the session.
                const outputFormat = (opts.format || config.defaultFormat) as 'json' | 'md';
                if (outputFormat === 'md') {
                    console.log(formatFactsAsMarkdown(facts));
                } else {
                    console.log(JSON.stringify(createSuccessEnvelope(facts), null, 2));
                }
                process.exitCode = 0;
                return;
            }

            const outputFormat = (opts.format || config.defaultFormat) as 'json' | 'md';
            if (outputFormat === 'json') {
                // The body under review, alongside the per-result facts. The
                // preview is deliberately `content` and not the display
                // fallback: this list exists so the Agent can read the
                // extracted text before approving it.
                console.log(JSON.stringify(createSuccessEnvelope({
                    ...facts,
                    pending: facts.pending.map((fact, index) => ({
                        ...fact,
                        index,
                        contentPreview: pending[index].content?.slice(0, 300),
                    })),
                    hint: 'Agent reviews content and approves with the id/revision objects returned here.',
                }), null, 2));
            } else {
                console.log(formatFactsAsMarkdown(facts));
                console.log('\n## Pending Results (awaiting Agent approval)\n');
                for (let i = 0; i < pending.length; i++) {
                    const r = pending[i];
                    console.log(`${i}. [${r.title || 'No Title'}](${r.url}) [${r.source || 'digdig'}]`);
                    if (r.content) {
                        const preview = r.content.slice(0, 300).replace(/\s+/g, ' ');
                        console.log(`   Preview: ${preview}${r.content.length > 300 ? '...' : ''}`);
                    }
                }
                console.log('\n**Agent writes ID/revision selections to session agent-inputs, then uses --approve-file.**');
            }
            process.exitCode = 0;
            return;
        }

        if (opts.enginesList) {
            try {
                const serverEngines = (await service.getEngines()).filter(engine => engine !== 'parallel');
                const { providers: configuredProviders, tavilyCli, details } = await configuredExternalProviders();

                // Both empty is a legitimate-looking but useless answer: nothing
                // this CLI can search with. Reaching here already means the
                // server answered (a failed fetch throws), so `serverEngines`
                // being empty now says exactly one thing — the server has no
                // enabled engines — and the `&&` reads correctly.
                if (serverEngines.length === 0 && configuredProviders.length === 0) {
                    const envelope = createErrorEnvelope(
                        'ENGINES_FETCH_EMPTY',
                        'No engines returned from SearXNG server',
                        { hint: 'Check if SearXNG server is properly configured', details: { providers: details, tavilyCli } }
                    );
                    console.log(JSON.stringify(envelope, null, 2));
                    process.exitCode = 1;
                    return;
                }

                // `source: 'server'` used to be a literal, so a provider name
                // configured locally was reported as if the server had returned
                // it. The breakdown cannot make that claim: each name is listed
                // under where it actually came from. `engines` stays flat so a
                // consumer reading the list is unaffected.
                const envelope = createSuccessEnvelope({
                    engines: [...serverEngines, ...configuredProviders],
                    sources: { server: serverEngines, local: configuredProviders },
                    tavilyCli,
                    providers: details,
                });
                console.log(JSON.stringify(envelope, null, 2));
                process.exitCode = 0;
            } catch (error) {
                const { providers: configuredProviders, tavilyCli, details } = await configuredExternalProviders();
                if (configuredProviders.length) {
                    console.log(JSON.stringify(createSuccessEnvelope({
                        engines: configuredProviders,
                        sources: { server: [], local: configuredProviders },
                        tavilyCli,
                        providers: details,
                        serverUnavailable: true,
                    }), null, 2));
                    process.exitCode = 0;
                    return;
                }
                if (error instanceof SearchError && error.code === 'CONFIG_MISSING') {
                    console.log(JSON.stringify(createErrorEnvelope(error.code, error.message, {
                        retryable: error.retryable, hint: error.hint, details: { providers: details, tavilyCli },
                    }), null, 2));
                    process.exitCode = 1;
                    return;
                }
                const envelope = createErrorEnvelope(
                    'ENGINES_FETCH_FAILED',
                    error instanceof Error ? error.message : 'Failed to fetch engines',
                    { retryable: true, hint: `Could not reach the SearXNG server at ${config.baseUrl}. Check that it is running and that the base URL is correct.` }
                );
                console.log(JSON.stringify(envelope, null, 2));
                process.exitCode = 1;
            }
            return;
        }

        if (opts.categoriesList) {
            try {
                const categories = await service.getCategories();
                if (categories.length === 0) {
                    const envelope = createErrorEnvelope(
                        'CATEGORIES_FETCH_EMPTY',
                        'No categories returned from SearXNG server',
                        { hint: 'Check if SearXNG server is properly configured' }
                    );
                    console.log(JSON.stringify(envelope, null, 2));
                    process.exitCode = 1;
                    return;
                }
                const envelope = createSuccessEnvelope({ categories, source: 'server' });
                console.log(JSON.stringify(envelope, null, 2));
                process.exitCode = 0;
            } catch (error) {
                if (printConfigError(error)) return;
                const envelope = createErrorEnvelope(
                    'CATEGORIES_FETCH_FAILED',
                    error instanceof Error ? error.message : 'Failed to fetch categories',
                    { hint: 'Check your network connection and SearXNG server status' }
                );
                console.log(JSON.stringify(envelope, null, 2));
                process.exitCode = 1;
            }
            return;
        }

        const queries = opts.queries
            ?.flatMap((value: string) => value.split(','))
            .map((q: string) => q.trim())
            .filter(Boolean);
        const code = await runSearch(service, {
            query: queryString,
            queries,
            engines: opts.engines?.split(',').map((e: string) => e.trim()).filter(Boolean),
            categories: opts.categories?.split(',').map((c: string) => c.trim()).filter(Boolean),
            limit: opts.limit,
            page: opts.page,
            language: opts.lang,
            timeRange: opts.time,
            format: opts.format,
            session: opts.session,
            owner: opts.owner,
            desc: opts.desc,
            merge: opts.merge,
            redundancy: opts.redundancy as 'warn' | 'adjust' | 'skip' | undefined,
        });
        process.exitCode = code;
    });

    try {
        await program.parseAsync(args, { from: 'user' });
    } catch (error) {
        if (error instanceof Error && error.name === 'CommanderError') {
            console.error(error.message);
            return 1;
        }
        throw error;
    }

    return null;
}
