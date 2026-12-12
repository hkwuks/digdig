/**
 * Searcher — BM25 search + SessionResult formatting.
 *
 * Searches an Orama index, formats results as SessionResult[]
 * with origin tool 'local-index', and injects them into the session pipeline
 * without opening a new round when one already exists.
 */

import { resolve } from 'path';
import { pathToFileURL } from 'url';
import { count, search as oramaSearch } from '@orama/orama';
import { distance as levenshtein } from 'fastest-levenshtein';
import { withSessionContext } from '../session-use.js';
import {
  hasIndex,
  loadIndexSnapshot,
  refreshIndex,
  refreshIndexIfStale,
} from './indexer.js';
import { DEFAULT_BOOST } from './types.js';
import {
  appendAndInjectSessionResults,
  countPendingResults,
  initSessionDir,
  resolveSessionPath,
  SessionResultInput,
} from '../session.js';

export interface DocSearchOptions {
  session: string;
  query: string;
  path: string;
  topK: number;
  boost?: Record<string, number>;
}

export interface DocSearchResult {
  session: string;
  query: string;
  path: string;
  added: number;
  totalPending: number;
  partial: boolean;
  freshness: 'fresh' | 'stale' | 'partial';
  refreshed: boolean;
  indexedAt: number | null;
  results: SessionResultInput[];
}

/**
 * Parse boost string like "title:3,headings:2,content:1"
 * into an object { title: 3, headings: 2, content: 1 }
 */
function parseBoost(raw: string): Record<string, number> {
  const boost: Record<string, number> = {};
  for (const pair of raw.split(',')) {
    const [k, v] = pair.split(':');
    if (k && v !== undefined) {
      boost[k.trim()] = parseFloat(v.trim());
    }
  }
  return boost;
}

/**
 * Search local documents and inject results into session.
 * Auto-indexes the path if not already indexed.
 */
export async function docSearch(opts: DocSearchOptions): Promise<DocSearchResult> {
  return withSessionContext(() => {
    if (opts.session !== 'new') resolveSessionPath(opts.session);
    return docSearchProtected(opts);
  });
}

async function docSearchProtected(opts: DocSearchOptions): Promise<DocSearchResult> {
  const { query, topK } = opts;
  const absPath = resolve(opts.path);

  // Validate query
  if (!query || query.trim().length === 0) {
    throw Object.assign(new Error('Query is empty'), { code: 'EMPTY_QUERY' });
  }

  // Auto-index if needed
  if (!hasIndex(absPath)) {
    try {
      await refreshIndex(absPath);
    } catch (err) {
      if ((err as { code?: string }).code === 'NO_INDEXABLE_FILES') {
        throw Object.assign(
          new Error(`No indexable files found in ${absPath} (supported: .md, .txt)`),
          { code: 'NO_INDEXABLE_FILES' }
        );
      }
      if ((err as { code?: string }).code === 'MEMORY_LIMIT_REACHED') {
        throw Object.assign(new Error('Not enough free memory to index any local documents.'), {
          code: 'MEMORY_LIMIT_REACHED',
        });
      }
      throw err;
    }
    if (!hasIndex(absPath)) {
      throw Object.assign(
        new Error(`No indexable files found in ${absPath} (supported: .md, .txt)`),
        { code: 'NO_INDEXABLE_FILES' }
      );
    }
  }

  let refreshed = false;
  let stale = false;
  try {
    refreshed = await refreshIndexIfStale(absPath);
  } catch {
    // A prior usable index is safer than turning a refresh issue into no search.
    stale = true;
  }

  // Load index
  let db: any;
  let meta;
  try {
    ({ db, meta } = await loadIndexSnapshot(absPath));
  } catch (error) {
    if ((error as { code?: string }).code === 'INDEX_BUSY') throw error;
    throw Object.assign(
      new Error('Failed to load search index. Try re-indexing with doc-index.'),
      { code: 'INDEX_LOAD_ERROR' }
    );
  }
  const partial = meta?.partial ?? false;
  const indexedAt = meta?.indexedAt ?? null;
  const freshness = stale ? 'stale' : partial ? 'partial' : 'fresh';

  // Determine boost
  const boost = opts.boost || DEFAULT_BOOST;

  // Search
  let searchResult: { hits: Array<{ id: string; score: number; document: any }> };
  try {
    searchResult = await oramaSearch(db, {
      term: query,
      mode: 'fulltext',
      limit: topK,
      boost,
    });
  } catch {
    throw Object.assign(
      new Error('Search failed'),
      { code: 'SEARCH_ERROR' }
    );
  }

  // BM25 zero-results fallback: fuzzy title match via Levenshtein
  if (!searchResult.hits || searchResult.hits.length === 0) {
    const fallback = await fuzzyTitleFallback(db, query, topK);
    if (fallback.length > 0) {
      searchResult = { hits: fallback };
    }
  }

  if (!searchResult.hits || searchResult.hits.length === 0) {
    return {
      session: opts.session,
      query,
      path: absPath,
      added: 0,
      totalPending: opts.session === 'new' ? 0 : countPendingResults(resolveSessionPath(opts.session)),
      partial,
      freshness,
      refreshed,
      indexedAt,
      results: [],
    };
  }

  // Format as SessionResult[]
  const results: SessionResultInput[] = [];
  const extractedAt = indexedAt || Date.now();
  for (const hit of searchResult.hits) {
    const doc = hit.document;

    // Build title: "DocumentName — Section / Subsection". `headings` holds
    // section headings only, so there is nothing to filter out here.
    const sectionParts: string[] = doc.headings ?? [];
    let title: string;
    if (sectionParts.length > 0) {
      title = `${doc.title || doc.filePath} — ${sectionParts.join(' / ')}`;
    } else {
      title = doc.title || doc.filePath || 'Untitled';
    }

    // Build file:/// URL with absolute path
    const url = pathToFileURL(resolve(absPath, doc.filePath));
    url.hash = `chunk-${doc.chunkIndex}`;

    results.push({
      url: url.href,
      title,
      contentType: 'extracted',
      content: doc.content || '',
      extractor: 'local-index',
      extractedAt,
      score: hit.score,
      filePath: doc.filePath,
      headings: doc.headings || [],
      chunkIndex: doc.chunkIndex,
      origins: [{ tool: 'local-index', query }],
    });
  }

  // Extracted local documents join the current round, or initialize the first.
  const sessionDir = resolveSessionPath(opts.session);
  initSessionDir(sessionDir);
  const { added } = appendAndInjectSessionResults(sessionDir, results);


  return {
    session: sessionDir,
    query,
    path: absPath,
    added,
    totalPending: countPendingResults(sessionDir),
    partial,
    freshness,
    refreshed,
    indexedAt,
    results,
  };
}

/**
 * Fallback when BM25 returns zero: match query words against document titles
 * using bounded edit distance. Short Han words need a closer match.
 */
async function fuzzyTitleFallback(
  db: any,
  query: string,
  topK: number,
): Promise<Array<{ id: string; score: number; document: any }>> {
  const qWords = query.toLowerCase().split(/\s+/).filter(Boolean).map(word => ({
    word,
    maxEdits: /\p{Script=Han}/u.test(word) ? Math.min(2, Math.floor(Array.from(word).length / 3)) : 2,
  }));
  if (qWords.length === 0) return [];

  const docs = (await oramaSearch(db, { limit: count(db) })).hits.map(hit => hit.document);

  const candidates: Array<{ doc: any; avgDist: number }> = [];

  for (const doc of docs) {
    const title = (doc.title || '').toLowerCase();
    const tWords = title.split(/\s+/).filter(Boolean);
    if (tWords.length === 0) continue;

    let matched = 0;
    let totalDist = 0;
    for (const { word, maxEdits } of qWords) {
      let best = Infinity;
      for (const tw of tWords) {
        const d = levenshtein(word, tw);
        if (d < best) best = d;
      }
      if (best <= maxEdits) { matched++; totalDist += best; }
    }
    // At least half the query words must find a fuzzy match
    if (matched >= Math.ceil(qWords.length / 2)) {
      candidates.push({ doc, avgDist: totalDist / matched });
    }
  }

  candidates.sort((a, b) => a.avgDist - b.avgDist);

  return candidates.slice(0, topK).map((c, i) => ({
    id: c.doc.id || String(i),
    score: 1 / (1 + c.avgDist),
    document: c.doc,
  }));
}

export { parseBoost };
