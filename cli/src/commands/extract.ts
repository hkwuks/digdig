import { feedbackLog, feedbackError } from '../feedback-log.js';
/** Extract bodies. Session convenience mode never revisits extracted/skipped records. */

import { ContentExtractor, ExtractedContent } from '../deep/extractor.js';
import { createErrorEnvelope, createSuccessEnvelope } from '../protocol.js';
import { SessionStateError } from '../deep/session-lock.js';
import { withSessionContext, withSessionExtraction } from '../deep/session-use.js';
import { getPendingExtractionResults, loadSessionResults, recordExtractionOutcome, resolveSessionPath, type ResultFailure } from '../deep/session.js';
import { dedupe, pageUrlKey, resultUrlKey } from '../deep/dedupe.js';

export interface ExtractOptions {
    urls?: string[];
    session?: string;
    jina?: boolean;
    obscura?: boolean;
}

function failureFrom(content: ExtractedContent): ResultFailure | undefined {
    if (content.error) {
        return {
            code: 'tool',
            message: content.error,
            retryable: content.retryable,
            rateLimited: content.rateLimited,
            retryAfterMs: content.retryAfterMs,
            retryAt: content.retryAt,
        };
    }
    if (!content.content?.trim()) return { code: 'empty', message: 'Extractor returned blank content' };
    return undefined;
}

async function runExtractInner(extractor: ContentExtractor, options: ExtractOptions): Promise<number> {
    if ((options.jina || options.obscura) && !options.urls?.length) {
        console.log(JSON.stringify(createErrorEnvelope(
            'SPECIAL_EXTRACTOR_REQUIRES_URLS',
            'Jina and Obscura require explicit session URLs so the Agent controls special extraction',
        ), null, 2));
        return 1;
    }

    try {
        const sessionDir = options.session && options.urls?.length !== 0
            ? resolveSessionPath(options.session)
            : undefined;
        const extract = () => runExtractBatch(extractor, options.urls ?? [], sessionDir);
        return await (sessionDir ? withSessionExtraction(sessionDir, extract) : extract());
    } catch (error) {
        if (error instanceof SessionStateError) {
            console.log(JSON.stringify(createErrorEnvelope(error.code, error.message, { retryable: error.code === 'SESSION_BUSY' }), null, 2));
            return 1;
        }
        console.log(JSON.stringify(createErrorEnvelope('EXTRACT_FAILED', error instanceof Error ? error.message : 'Content extraction failed', { retryable: true }), null, 2));
        return 1;
    }
}

async function runExtractBatch(extractor: ContentExtractor, urls: string[], sessionDir?: string): Promise<number> {
    let pendingIds: Set<string> | undefined;
    if (sessionDir && urls.length) {
        const known = new Set(loadSessionResults(sessionDir).map(pageUrlKey));
        const unknown = urls.find(url => !known.has(pageUrlKey({ url })));
        if (unknown) {
            console.log(JSON.stringify(createErrorEnvelope('UNKNOWN_SESSION_URL', `URL is not a result in this session: ${unknown}`), null, 2));
            return 1;
        }
    } else if (sessionDir) {
        const pending = getPendingExtractionResults(sessionDir);
        pendingIds = new Set(pending.map(result => result.id));
        urls = pending.map(result => result.url).filter(url => !url.startsWith('file:'));
    }

    if (sessionDir) {
        const pages = new Set<string>();
        urls = urls.filter(url => {
            const key = pageUrlKey({ url });
            if (pages.has(key)) return false;
            pages.add(key);
            return true;
        });
    }

    if (!urls.length) {
        const message = sessionDir
            ? 'No unextracted session URLs are eligible for extraction'
            : 'Provide at least one URL with --urls, or use --session without --urls to extract pending results';
        console.log(JSON.stringify(createErrorEnvelope('NO_URLS', message), null, 2));
        return 1;
    }

    const started = Date.now();
    feedbackLog('extract_batch', 'start', { count: urls.length });
    const results = await extractor.extractBatch(urls);
    const responses: ExtractedContent[] = [];
    const deferred: string[] = [];
    for (const result of results) {
        if ('deferred' in result) deferred.push(result.url);
        else responses.push(result);
    }
    feedbackLog('extract_batch', 'ok', { durationMs: Date.now() - started, count: responses.length });
    for (const response of responses) {
        const provider = response.method ?? 'unknown';
        feedbackLog('extract_method', failureFrom(response) ? 'error' : 'ok', { provider });
    }
    const valid = responses.filter(response => !failureFrom(response));
    const extracted = dedupe(valid);
    const retained = new Set(extracted.map(response => resultUrlKey(response)));
    const outcomes = responses.map(response => {
        const failure = failureFrom(response) ?? (retained.has(resultUrlKey(response)) ? undefined : { code: 'tool' as const, message: 'Duplicate extracted body' });
        return failure ? { url: response.url, failure } : { ...response, extractor: response.method ?? 'unknown' };
    });
    const returned = new Set(results.map(result => resultUrlKey(result)));
    for (const url of urls) {
        if (!returned.has(resultUrlKey({ url }))) outcomes.push({ url, failure: { code: 'tool', message: 'Extractor returned no result' } });
    }
    const session = sessionDir ? recordExtractionOutcome(sessionDir, outcomes, pendingIds) : undefined;
    const failures = outcomes.filter((outcome): outcome is { url: string; failure: ResultFailure } => 'failure' in outcome);
    const failed = failures.map(outcome => outcome.url);
    let rateLimited: ResultFailure | undefined;
    for (const { failure } of failures) {
        if (failure.rateLimited && (!rateLimited || (failure.retryAt ?? -1) > (rateLimited.retryAt ?? -1))) rateLimited = failure;
    }
    const stats = {
        total: urls.length, success: extracted.length, failed: failed.length,
        ...(deferred.length ? { deferred: deferred.length } : {}),
    };
    if (rateLimited && extracted.length === 0) {
        console.log(JSON.stringify(createErrorEnvelope(
            'JINA_RATE_LIMITED',
            rateLimited.message,
            {
                retryable: true,
                details: {
                    failed,
                    ...(deferred.length ? { deferred } : {}),
                    failureDetails: failures,
                    stats,
                    session,
                    retryAfterMs: rateLimited.retryAfterMs,
                    retryAt: rateLimited.retryAt,
                },
            },
        ), null, 2));
        return 1;
    }
    if (extracted.length === 0) {
        console.log(JSON.stringify(createErrorEnvelope('EXTRACT_FAILED', 'No URLs were extracted successfully', {
            retryable: failures.some(outcome => outcome.failure.retryable !== false),
            details: { failed, failureDetails: failures, stats, ...(session ? { session } : {}) },
        }), null, 2));
        return 1;
    }
    console.log(JSON.stringify(createSuccessEnvelope({
        extracted,
        failed,
        ...(deferred.length ? { deferred } : {}),
        failureDetails: failures,
        skipped: [],
        stats,
        ...(session ? { session } : {}),
        ...(rateLimited ? { rateLimit: { retryAfterMs: rateLimited.retryAfterMs, retryAt: rateLimited.retryAt } } : {}),
    }), null, 2));
    return 0;
}

export async function runExtract(extractor: ContentExtractor, options: ExtractOptions): Promise<number> {
    return withSessionContext(() => runExtractProtected(extractor, options));
}

async function runExtractProtected(extractor: ContentExtractor, options: ExtractOptions): Promise<number> {
    const started = Date.now();
    feedbackLog('extract', 'start');
    try {
        const result = await runExtractInner(extractor, options);
        feedbackLog('extract', result === 0 ? 'ok' : 'error', { durationMs: Date.now() - started });
        return result;
    } catch (error) {
        feedbackLog('extract', 'error', { durationMs: Date.now() - started, error: feedbackError(error) });
        throw error;
    }
}
