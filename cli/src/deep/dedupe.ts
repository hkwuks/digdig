/**
 * Deduplication utilities for search results
 */

export interface DedupItem {
    url: string;
    title: string;
    content: string;
    imageUrl?: string;
}

function normalizeUrl(url: string, keepFragment = false): string {
    try {
        const u = new URL(url);
        // Remove trailing slash, sort params, strip fragments
        u.pathname = u.pathname.replace(/\/$/, '') || '/';
        if (!keepFragment) u.hash = '';
        u.searchParams.sort();
        return u.toString();
    } catch {
        return url;
    }
}

/** Keep a local document's chunk fragment, while normalizing all other URLs. */
export function pageUrlKey(result: { url: string; source?: string }): string {
    const normalized = normalizeUrl(result.url);
    if (result.source !== 'local' && !result.url.startsWith('file:')) return normalized;

    try {
        return `${normalized}${new URL(result.url).hash}`;
    } catch {
        return result.url;
    }
}

/** The source page and image URL together identify an image discovery. */
export function resultUrlKey(result: { url: string; source?: string; imageUrl?: string }): string {
    const page = pageUrlKey(result);
    return result.imageUrl ? JSON.stringify([page, normalizeUrl(result.imageUrl, true)]) : page;
}

/**
 * The source a result came from, for counting distinct sources.
 *
 * Distinct from `resultUrlKey`, which identifies the result itself. A `file:`
 * URL has no host, and returning an empty string for it — as the hand-rolled
 * copies of this logic variously did — made a pure local session report zero
 * sources. A local document's source is its path.
 */
export function sourceKey(url: string): string | undefined {
    try {
        const parsed = new URL(url);
        if (parsed.protocol === 'file:') return parsed.pathname || undefined;
        return parsed.hostname.replace(/^www\./, '').toLowerCase() || undefined;
    } catch {
        return undefined;
    }
}

export function dedupeByUrl<T extends DedupItem>(items: T[], seen = new Set<string>()): T[] {
    return items.filter(item => {
        const key = resultUrlKey(item);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

const NGRAM_SIZE = 5;
const SHORT_TEXT_LENGTH = 300;

function normalizeText(text: string): string {
    return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

function characterNgrams(text: string): Set<string> {
    const ngrams = new Set<string>();
    for (let index = 0; index <= text.length - NGRAM_SIZE; index++) {
        ngrams.add(text.slice(index, index + NGRAM_SIZE));
    }
    return ngrams;
}

export function jaccardSimilarity(left: string, right: string): number {
    const normalizedLeft = normalizeText(left);
    const normalizedRight = normalizeText(right);
    if (normalizedLeft === normalizedRight) return 1;
    if (normalizedLeft.length < NGRAM_SIZE || normalizedRight.length < NGRAM_SIZE) return 0;

    const leftNgrams = characterNgrams(normalizedLeft);
    const rightNgrams = characterNgrams(normalizedRight);
    let intersection = 0;
    for (const ngram of leftNgrams) {
        if (rightNgrams.has(ngram)) intersection++;
    }
    return intersection / (leftNgrams.size + rightNgrams.size - intersection);
}

function jaccardThreshold(left: string, right: string, threshold: number): number {
    return Math.min(left.length, right.length) < SHORT_TEXT_LENGTH
        ? Math.max(threshold, 0.97)
        : threshold;
}

export function dedupeByJaccard<T extends DedupItem>(items: T[], threshold: number = 0.92, contents: string[] = []): T[] {
    const kept: T[] = [];

    // ponytail: O(n^2) comparison is acceptable for bounded result batches; add candidate indexing if batches grow.
    for (const item of items) {
        const content = item.content;
        if (item.imageUrl) {
            kept.push(item);
            continue;
        }
        let isDuplicate = false;
        for (const existing of contents) {
            if (jaccardSimilarity(content, existing) >= jaccardThreshold(content, existing, threshold)) {
                isDuplicate = true;
                break;
            }
        }

        if (!isDuplicate) {
            kept.push(item);
            contents.push(content);
        }
    }

    return kept;
}

/** Pages from a single provider may share the same URL and text history. */
export function dedupe<T extends DedupItem>(
    items: T[], threshold: number = 0.92, seen?: { urls: Set<string>; contents: string[] }
): T[] {
    return dedupeByJaccard(dedupeByUrl(items, seen?.urls), threshold, seen?.contents);
}

/**
 * A titled result needs text or a provider-supplied image URL.
 */
export function filterEmptyResults<T extends { title: string; content: string; imageUrl?: string }>(items: T[]): T[] {
    return items.filter(item => item.title.trim().length > 0 && (item.content.trim().length > 0 || Boolean(item.imageUrl?.trim())));
}
