import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, readFileSync } from 'fs';
import { execFileSync } from 'child_process';
import { join, dirname, resolve } from 'path';
import { tmpdir } from 'os';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'url';
import { scan, scanBatches, scanFiles } from '../../src/deep/local-doc/scanner.js';
import { buildIndex, buildIndexFromBatches, buildIndexFromScannedFiles, calculateIndexMemoryBudget, getIndexMeta, getIndexPath, hasIndex, loadIndex, refreshIndex, refreshIndexIfStale } from '../../src/deep/local-doc/indexer.js';
import { docSearch } from '../../src/deep/local-doc/searcher.js';
import { runDocSearch } from '../../src/commands/doc-search.js';
import { runCli } from '../../src/runCli.js';
import { config } from '../../src/config.js';
import { buildPendingReport } from '../../src/deep/pending-facts.js';
import { appendSessionResults, approveResults, loadSessionResults, loadSessionRounds, resolveSessionPath } from '../../src/deep/session.js';

// Helper: create temp directory with test files
function createTestDir(files: Record<string, string>): string {
    const dir = mkdtempSync(join(tmpdir(), 'sxng-ldoc-'));
    for (const [relPath, content] of Object.entries(files)) {
        const absPath = join(dir, relPath);
        mkdirSync(dirname(absPath), { recursive: true });
        writeFileSync(absPath, content, 'utf-8');
    }
    return dir;
}

function runGit(dir: string, args: string[]): void {
    execFileSync('git', ['-C', dir, ...args], { stdio: 'ignore' });
}

async function withIndexRoot<T>(fn: () => Promise<T>): Promise<T> {
    const originalCwd = process.cwd();
    const indexRoot = mkdtempSync(join(tmpdir(), 'sxng-index-root-'));
    process.chdir(indexRoot);
    try {
        return await fn();
    } finally {
        process.chdir(originalCwd);
        rmSync(indexRoot, { recursive: true, force: true });
    }
}

// ── Scanner Tests ────────────────────────────────────────────────

describe('local-doc scanner', () => {
    let testDir: string;

    afterEach(() => {
        if (testDir) rmSync(testDir, { recursive: true, force: true });
    });

    it('scans markdown files and chunks by heading', () => {
        testDir = createTestDir({
            'doc.md': '# Title\n\nIntro text\n\n## Section 1\n\nContent one\n\n## Section 2\n\nContent two',
        });
        const chunks = scan(testDir);
        expect(chunks.length).toBe(3);
        expect(chunks[0].filePath).toBe('doc.md');
        expect(chunks[0].content).toContain('Intro text');
        expect(chunks[1].content).toContain('Content one');
        expect(chunks[2].content).toContain('Content two');
    });

    it('parses YAML frontmatter title', () => {
        testDir = createTestDir({
            'note.md': '---\ntitle: My Note\n---\n\n# Heading\n\nContent here',
        });
        const chunks = scan(testDir);
        expect(chunks.length).toBeGreaterThanOrEqual(1);
        expect(chunks[0].title).toBe('My Note');
    });

    it('uses filename as fallback when no frontmatter title', () => {
        testDir = createTestDir({
            'no-frontmatter.md': '# Just Content\n\nPlain text here',
        });
        const chunks = scan(testDir);
        expect(chunks.length).toBeGreaterThanOrEqual(1);
        expect(chunks[0].title).toBe('no-frontmatter.md');
    });

    it('keeps the document title out of the section headings', () => {
        // The common shape: frontmatter title and the first H1 are the same
        // words. `headings` is section headings only, so the title appears once.
        testDir = createTestDir({
            'same.md': '---\ntitle: My Title\n---\n\n# My Title\n\nBody text here.',
        });
        const chunks = scan(testDir);
        expect(chunks[0].title).toBe('My Title');
        expect(chunks[0].headings).toEqual(['My Title']);
    });

    it('preserves the same Markdown title, headings and text with either line ending', () => {
        const markdown = '---\ntitle: 架构\n---\n\n# 存储\n\n第一段。\n\n# 检索\n\n第二段。';
        testDir = createTestDir({ 'lf.md': markdown, 'crlf.md': markdown.replace(/\n/g, '\r\n') });
        const sections = (file: string) => scan(testDir).filter(c => c.filePath === file)
            .map(({ title, headings, content }) => ({ title, headings, content }));
        expect(sections('lf.md')).toHaveLength(2);
        expect(sections('crlf.md')).toEqual(sections('lf.md'));
    });

    it('leaves headings alone when there is no frontmatter title', () => {
        testDir = createTestDir({
            'plain.md': '# First\n\nOne.\n\n# Second\n\nTwo.',
        });
        const chunks = scan(testDir);
        expect(chunks[0].headings).toEqual(['First']);
        expect(chunks[1].headings).toEqual(['Second']);
    });

    it('does not duplicate a frontmatter title that differs from the heading', () => {
        testDir = createTestDir({
            'differs.md': '---\ntitle: Document Title\n---\n\n# Section A\n\nBody.',
        });
        const chunks = scan(testDir);
        expect(chunks[0].title).toBe('Document Title');
        expect(chunks[0].headings).toEqual(['Section A']);
    });

    it('splits txt files by paragraphs', () => {
        testDir = createTestDir({
            'notes.txt': 'First paragraph.\n\nSecond paragraph.\n\nThird paragraph.',
        });
        const chunks = scan(testDir);
        expect(chunks.length).toBe(3);
        expect(chunks[0].content).toContain('First paragraph');
        expect(chunks[1].content).toContain('Second paragraph');
        expect(chunks[2].content).toContain('Third paragraph');
    });

    it('filters by custom extensions', () => {
        testDir = createTestDir({
            'a.md': '# A\n\nContent',
            'b.txt': 'Plain text',
            'c.json': '{"key": "value"}',
        });
        const chunks = scan(testDir, { extensions: ['json'] });
        expect(chunks.length).toBe(1);
        expect(chunks[0].filePath).toBe('c.json');
    });

    it('skips files > maxFileSize', () => {
        testDir = createTestDir({
            'small.md': '# Small\n\ncontent',
        });
        // Write a large file directly
        const largePath = join(testDir, 'large.md');
        writeFileSync(largePath, '# ' + 'x'.repeat(1024 * 1024)); // ~1MB of content
        const chunks = scan(testDir, { maxFileSize: 100 }); // 100 bytes max
        expect(chunks.length).toBe(1); // only small.md
        expect(chunks[0].filePath).toBe('small.md');
    });

    it('throws for nonexistent path', () => {
        expect(() => scan(resolve('/nonexistent-path-12345'))).toThrow('Path not found');
    });

    it('returns empty array for path with no matching files', () => {
        testDir = createTestDir({});
        const chunks = scan(testDir);
        expect(chunks).toEqual([]);
    });

    it('skips empty files', () => {
        testDir = createTestDir({
            'empty.md': '',
            'real.md': '# Real\n\nContent',
        });
        const chunks = scan(testDir);
        expect(chunks.length).toBe(1);
        expect(chunks[0].filePath).toBe('real.md');
    });

    it('yields one file batch at a time for streaming indexing', () => {
        testDir = createTestDir({
            'a.md': '# A\n\nFirst document',
            'b.txt': 'Second document',
        });

        const batches = scanBatches(testDir);
        const first = batches.next();
        const second = batches.next();

        expect(first.value?.[0].filePath).toBe('a.md');
        expect(second.value?.[0].filePath).toBe('b.txt');
    });
});

// ── Indexer Tests ─────────────────────────────────────────────────

describe('local-doc indexer', () => {
    let testDir: string;
    let sxngDir: string;

    beforeEach(() => {
        // Create test docs
        testDir = createTestDir({
            'rust.md': '---\ntitle: Rust Guide\n---\n\n# Async\n\nAsync in Rust uses futures.\n\n# Ownership\n\nOwnership is unique to Rust.',
        });
    });

    afterEach(() => {
        if (testDir) rmSync(testDir, { recursive: true, force: true, maxRetries: 3 });
        if (sxngDir) rmSync(sxngDir, { recursive: true, force: true });
    });

    it('derives the index budget from total memory, free memory, and a fixed ceiling', () => {
        const mib = 1024 * 1024;

        expect(calculateIndexMemoryBudget(8 * 1024 * mib, 6 * 1024 * mib)).toBe(256 * mib);
        expect(calculateIndexMemoryBudget(4 * 1024 * mib, 128 * mib)).toBeCloseTo(25.6 * mib, 0);
        expect(calculateIndexMemoryBudget(4 * 1024 * mib, 8 * mib)).toBeCloseTo(1.6 * mib, 0);
    });

    it('persists the completed batches when the memory budget is reached', async () => {
        const batches = [
            [{ id: 'one', filePath: 'one.txt', title: 'one', content: 'a'.repeat(10), headings: [], chunkIndex: 0, totalChunks: 1 }],
            [{ id: 'two', filePath: 'two.txt', title: 'two', content: 'b'.repeat(300_000), headings: [], chunkIndex: 0, totalChunks: 1 }],
        ];

        const result = await buildIndexFromBatches(testDir, batches, 1024 * 1024);

        expect(result.meta).toMatchObject({ files: 1, chunks: 1, partial: true, memoryBudgetBytes: 1024 * 1024 });
        expect(hasIndex(testDir)).toBe(true);
    });

    it('reports an exhausted memory budget when no batch can be indexed', async () => {
        const batches = [
            [{ id: 'one', filePath: 'one.txt', title: 'one', content: 'a'.repeat(300_000), headings: [], chunkIndex: 0, totalChunks: 1 }],
        ];

        await expect(buildIndexFromBatches(testDir, batches, 1024 * 1024)).rejects.toMatchObject({
            code: 'MEMORY_LIMIT_REACHED',
        });
    });

    // The budget check subtracts two heap samples, and a GC between them made
    // the result negative — which relaxed the check by its own magnitude and let
    // a batch through that the budget should have refused. It surfaced as this
    // suite failing intermittently on CI while passing locally, because whether
    // a GC lands between the two samples is not under the test's control.
    //
    // Forcing the sample negative makes it deterministic. Without the floor in
    // heapGrowthBytes this rejects nothing and fails every run, which is the
    // point: the old code passed or failed depending on the weather.
    it('rejects an oversized batch even when the heap sample swings negative', async () => {
        const batches = [
            [{ id: 'one', filePath: 'one.txt', title: 'one', content: 'a'.repeat(300_000), headings: [], chunkIndex: 0, totalChunks: 1 }],
        ];
        const realUsage = process.memoryUsage.bind(process);

        // First call is the baseline, then every sample reads 800 KB below it.
        let call = 0;
        vi.spyOn(process, 'memoryUsage').mockImplementation((() => {
            const usage = realUsage();
            return call++ === 0 ? usage : { ...usage, heapUsed: usage.heapUsed - 800_000 };
        }) as typeof process.memoryUsage);

        try {
            await expect(buildIndexFromBatches(testDir, batches, 1024 * 1024)).rejects.toMatchObject({
                code: 'MEMORY_LIMIT_REACHED',
            });
        } finally {
            vi.restoreAllMocks();
        }
    });

    it('builds index from scanned chunks', async () => {
        const chunks = scan(testDir);
        expect(chunks.length).toBeGreaterThan(0);

        const result = await buildIndex(testDir, chunks);
        expect(result.meta.files).toBe(1);
        expect(result.meta.chunks).toBe(2); // 2 sections
        expect(result.meta.rootPath).toBe(testDir);
        expect(result.meta.indexedAt).toBeGreaterThan(0);
        expect(result.indexPath).toContain(join('.digdig', 'docs'));
    });

    it('searches Chinese words after persisting and loading an index', async () => {
        const chunks = [{
            id: 'chinese',
            filePath: 'guide.md',
            title: 'Guide',
            content: '\u4e2d\u6587\u90e8\u7f72\u6743\u9650\u914d\u7f6e',
            headings: [],
            chunkIndex: 0,
            totalChunks: 1,
        }];

        await buildIndex(testDir, chunks);
        const db = await loadIndex(testDir);
        const { search } = await import('@orama/orama');
        const result = await search(db, { term: '\u90e8\u7f72', mode: 'fulltext', limit: 5 });

        expect(result.hits).toHaveLength(1);
    });

    it('persists and restores index', async () => {
        sxngDir = mkdtempSync(join(tmpdir(), 'sxng-root-'));
        const origCwd = process.cwd;
        // Temporarily change cwd so .sxng lands in our temp dir
        // Instead, just build and check hasIndex
        const chunks = scan(testDir);
        await buildIndex(testDir, chunks);

        expect(hasIndex(testDir)).toBe(true);

        // Load and verify
        const db = await loadIndex(testDir);
        expect(db).toBeTruthy();

        // Search restored index
        const { search } = await import('@orama/orama');
        const r = await search(db, { term: 'async', mode: 'fulltext', limit: 5 });
        expect(r.hits.length).toBeGreaterThanOrEqual(1);
    });

    it('returns index metadata', async () => {
        const chunks = scan(testDir);
        await buildIndex(testDir, chunks);

        const meta = getIndexMeta(testDir);
        expect(meta).not.toBeNull();
        expect(meta!.files).toBe(1);
        expect(meta!.chunks).toBe(2);
    });

    it('reports no index when none exists', () => {
        // Use a directory that exists but has no .sxng/docs/ index
        const noIndexDir = mkdtempSync(join(tmpdir(), 'sxng-noindex-'));
        try {
            expect(hasIndex(noIndexDir)).toBe(false);
            expect(getIndexMeta(noIndexDir)).toBeNull();
        } finally {
            rmSync(noIndexDir, { recursive: true, force: true });
        }
    });

    it('handles empty chunks list gracefully', async () => {
        const result = await buildIndex(testDir, []);
        expect(result.meta.files).toBe(0);
        expect(result.meta.chunks).toBe(0);
    });

    it('updates changed documents using the content-hash manifest', async () => {
        await withIndexRoot(async () => {
            const initial = await buildIndexFromScannedFiles(testDir, scanFiles(testDir));
            expect(initial.meta.source?.git).toBeUndefined();

            writeFileSync(join(testDir, 'rust.md'), '# Updated\n\nIncremental indexing stores new content.', 'utf-8');
            await refreshIndex(testDir);

            const db = await loadIndex(testDir);
            const { search } = await import('@orama/orama');
            expect((await search(db, { term: 'incremental', mode: 'fulltext', limit: 5 })).hits).toHaveLength(1);
            expect((await search(db, { term: 'ownership', mode: 'fulltext', limit: 5 })).hits).toHaveLength(0);
        });
    });

    it('preserves custom extensions when rebuilding a partial index', async () => {
        await withIndexRoot(async () => {
            writeFileSync(join(testDir, 'custom.json'), '{"key":"uniquejsonvalue"}', 'utf-8');
            await buildIndexFromScannedFiles(testDir, scanFiles(testDir, { extensions: ['json'] }), undefined, ['json']);
            const metaPath = join(getIndexPath(testDir), 'meta.json');
            const meta = JSON.parse(readFileSync(metaPath, 'utf-8'));
            meta.partial = true;
            writeFileSync(metaPath, JSON.stringify(meta), 'utf-8');

            const result = await refreshIndex(testDir);
            expect(result.meta.source?.extensions).toEqual(['.json']);
            expect(Object.keys(result.meta.source?.files ?? {})).toEqual(['custom.json']);
            const { search } = await import('@orama/orama');
            expect((await search(await loadIndex(testDir), { term: 'uniquejsonvalue', mode: 'fulltext' })).hits).toHaveLength(1);
        });
    });

    it('uses Git changes for tracked documents and hashes for untracked documents', async () => {
        await withIndexRoot(async () => {
            runGit(testDir, ['init']);
            runGit(testDir, ['config', 'user.email', 'test@example.com']);
            runGit(testDir, ['config', 'user.name', 'Test User']);
            runGit(testDir, ['add', 'rust.md']);
            runGit(testDir, ['commit', '-m', 'Initial documents']);
            const originalContent = readFileSync(join(testDir, 'rust.md'), 'utf-8');

            const initial = await buildIndexFromScannedFiles(testDir, scanFiles(testDir));
            expect(initial.meta.source?.git?.head).toBeTruthy();

            writeFileSync(join(testDir, 'rust.md'), '# Updated\n\nGit diff detects committed changes.', 'utf-8');
            runGit(testDir, ['add', 'rust.md']);
            runGit(testDir, ['commit', '-m', 'Update documents']);
            await refreshIndex(testDir);
            expect(getIndexMeta(testDir)?.source?.git?.head).not.toBe(initial.meta.source?.git?.head);

            writeFileSync(join(testDir, 'rust.md'), '# Updated\n\nGit diff detects uncommitted changes.', 'utf-8');
            await refreshIndex(testDir);
            expect(getIndexMeta(testDir)?.source?.git).toBeUndefined();

            writeFileSync(join(testDir, 'rust.md'), originalContent, 'utf-8');
            await refreshIndex(testDir);

            writeFileSync(join(testDir, 'untracked.md'), '# Local\n\nHash fallback detects this document.', 'utf-8');
            await refreshIndex(testDir);

            const db = await loadIndex(testDir);
            const { search } = await import('@orama/orama');
            expect((await search(db, { term: 'git diff', mode: 'fulltext', limit: 5 })).hits).toHaveLength(0);
            expect((await search(db, { term: 'hash fallback', mode: 'fulltext', limit: 5 })).hits).toHaveLength(1);
            expect((await search(db, { term: 'ownership', mode: 'fulltext', limit: 5 })).hits).toHaveLength(1);
        });
    }, 15_000);

    it.each(['committed', 'untracked', 'previously missed'])('indexes a Chinese Git filename (%s)', async state => {
        await withIndexRoot(async () => {
            runGit(testDir, ['init']);
            runGit(testDir, ['config', 'core.quotepath', 'true']);
            runGit(testDir, ['config', 'user.email', 'test@example.com']);
            runGit(testDir, ['config', 'user.name', 'Test User']);
            runGit(testDir, ['add', 'rust.md']);
            runGit(testDir, ['commit', '-m', 'Initial document']);
            await buildIndexFromScannedFiles(testDir, scanFiles(testDir));

            const filename = '中文 笔记.md';
            writeFileSync(join(testDir, filename), 'uniquefindableword', 'utf8');
            if (state !== 'untracked') {
                runGit(testDir, ['add', '--', filename]);
                runGit(testDir, ['commit', '-m', 'Add note']);
            }
            if (state === 'previously missed') {
                // Old refreshes could advance HEAD without indexing the quoted path.
                const metaPath = join(getIndexPath(testDir), 'meta.json');
                const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
                meta.source.git = { head: execFileSync('git', ['-C', testDir, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() };
                writeFileSync(metaPath, JSON.stringify(meta));
                expect(await refreshIndexIfStale(testDir)).toBe(true);
                expect(await refreshIndexIfStale(testDir)).toBe(false);
            } else {
                await refreshIndex(testDir);
            }
            const { search } = await import('@orama/orama');
            const result = await search(await loadIndex(testDir), { term: 'uniquefindableword', mode: 'fulltext' });
            expect(result.hits.map(hit => hit.document.filePath)).toEqual([filename]);
        });
    }, 15_000);

    it('only refreshes a stale index', async () => {
        await withIndexRoot(async () => {
            await buildIndexFromScannedFiles(testDir, scanFiles(testDir));
            expect(await refreshIndexIfStale(testDir)).toBe(false);

            const metaPath = join(getIndexPath(testDir), 'meta.json');
            const meta = JSON.parse(readFileSync(metaPath, 'utf-8'));
            meta.indexedAt = Date.now() - 31 * 24 * 60 * 60 * 1000;
            writeFileSync(metaPath, JSON.stringify(meta), 'utf-8');

            expect(await refreshIndexIfStale(testDir)).toBe(true);
        });
    });
});

// ── Searcher Tests ────────────────────────────────────────────────

describe('local-doc searcher', () => {
    let testDir: string;
    let sessionDir: string;

    beforeEach(() => {
        testDir = createTestDir({
            'guide.md': '---\ntitle: Programming Guide\n---\n\n# Async\n\nRust async with tokio runtime.\n\n# Sync\n\nSynchronous code is simpler.',
            'deploy.txt': 'Deployment uses Docker.\n\nConfiguration via environment.\n\nHealth checks required.',
        });
    });

    afterEach(() => {
        if (testDir) rmSync(testDir, { recursive: true, force: true });
        if (sessionDir) rmSync(sessionDir, { recursive: true, force: true });
    });

    it('keeps a pending revision on a repeat search and advances it after an actual edit', async () => {
        await withIndexRoot(async () => {
            const options = { session: 'revision', query: 'tokio', path: testDir, topK: 1 };
            const first = await docSearch(options);
            // Simulate a saved record that used query time as its extraction time.
            appendSessionResults(first.session, [{ ...first.results[0], extractedAt: Date.now() - 60_000 }]);
            const [{ id, revision }] = loadSessionResults(first.session);

            await docSearch(options);
            expect(loadSessionResults(first.session)[0].revision).toBe(revision);
            expect(approveResults(first.session, [{ id, revision }]).approved).toBe(1);
            const approvedRevision = loadSessionResults(first.session)[0].revision;

            writeFileSync(join(testDir, 'guide.md'), '# Async\n\nTokio documentation now includes cancellation.');
            await refreshIndex(testDir);
            await docSearch(options);
            expect(loadSessionResults(first.session).find(result => result.id === id)).toMatchObject({
                status: 'pending',
                content: expect.stringContaining('cancellation'),
            });
            expect(approveResults(first.session, [{ id, revision: approvedRevision }]).error?.code).toBe('RESULT_REVISION_CONFLICT');
        });
    });

    it('reports the actual pending count when a local query has no hits', async () => {
        await withIndexRoot(async () => {
            sessionDir = resolveSessionPath('pending-count');
            appendSessionResults(sessionDir, [1, 2, 3].map(index => ({
                url: 'https://example.test/' + index,
                title: 'Fixture',
                content: 'An extracted body.',
                contentType: 'extracted' as const,
                extractor: 'fixture',
                extractedAt: 1,
                origins: [{ tool: 'fixture', query: 'test' }],
            })));

            const result = await docSearch({ session: sessionDir, query: 'zzzzzzzzzzzz', path: testDir, topK: 5 });
            expect(result).toMatchObject({ added: 0, totalPending: 3, results: [] });
            expect(loadSessionResults(sessionDir)).toHaveLength(3);
        });
    });

    it('reports the old index time when refresh is blocked and search uses that index', async () => {
        await withIndexRoot(async () => {
            const options = { session: 'stale', query: 'tokio', path: testDir, topK: 1, boost: 'content:1' };
            await docSearch({ ...options, boost: { content: 1 } });
            const indexPath = getIndexPath(testDir);
            const metaPath = join(indexPath, 'meta.json');
            const indexedAt = Date.now() - 31 * 24 * 60 * 60 * 1000;
            const meta = JSON.parse(readFileSync(metaPath, 'utf-8'));
            writeFileSync(metaPath, JSON.stringify({ ...meta, indexedAt }), 'utf-8');
            const guard = new DatabaseSync(join(indexPath, '.index-lock.sqlite'), { timeout: 0 });
            guard.exec('BEGIN IMMEDIATE');

            const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
            try {
                expect(await runDocSearch(options)).toBe(0);
                expect(JSON.parse(String(output.mock.lastCall![0])).data).toMatchObject({
                    freshness: 'stale', refreshed: false, indexedAt, results: [expect.any(Object)],
                });
            } finally {
                output.mockRestore();
                guard.close();
            }
        });
    });

    it('round-trips a Chinese local file name with a hash without consuming the chunk fragment', async () => {
        await withIndexRoot(async () => {
            const file = join(testDir, '设计#草稿.md');
            writeFileSync(file, '# 设计\n\nUnique source marker: quasar.');
            const { results } = await docSearch({ session: 'file-url', query: 'quasar', path: testDir, topK: 1 });
            const url = new URL(results[0].url);
            expect(fileURLToPath(url)).toBe(file);
            expect(url.hash).toBe('#chunk-0');
        });
    });

    it('finds a misspelled title and does not repeat the frontmatter title', async () => {
        sessionDir = resolveSessionPath('new');
        const result = await docSearch({ session: sessionDir, query: 'programmimg', path: testDir, topK: 5 });
        expect(result.results.length).toBeGreaterThan(0);
        expect(result.results[0].title).toMatch(/^Programming Guide(?: — Async)?$/);
        expect(result.results[0].title).not.toContain('Programming Guide — Programming Guide');
    });

    it('does not inject unrelated short Chinese titles on a full-text miss', async () => {
        for (const [name, title] of [['tax', '税法'], ['garden', '园艺']]) {
            writeFileSync(join(testDir, name + '.md'), '---\ntitle: ' + title + '\n---\n\n测试文档。');
        }
        sessionDir = resolveSessionPath('new');
        const search = (query: string) => docSearch({ session: sessionDir, query, path: testDir, topK: 5 });
        expect((await search('芯片')).results).toEqual([]);
        expect((await search('芯')).results).toEqual([]);
        expect(loadSessionResults(sessionDir)).toHaveLength(0);
        expect((await search('税法')).results.map(r => r.title)).toContain('税法');
    });

    it('returns the same single paragraph from LF and CRLF documents', async () => {
        const paragraphs = Array.from({ length: 120 }, (_, i) => i === 60 ? '唯一命中 orchidneedle。' : `验收工单第 ${i} 项。`);
        for (const [name, eol] of [['windows', '\r\n'], ['unix', '\n']]) {
            writeFileSync(join(testDir, name + '.txt'), paragraphs.join(eol + eol));
        }
        sessionDir = resolveSessionPath('new');
        const hits = (await docSearch({ session: sessionDir, query: 'orchidneedle', path: testDir, topK: 5 })).results;
        expect(hits.map(hit => hit.filePath).sort()).toEqual(['unix.txt', 'windows.txt']);
        expect(hits.map(hit => hit.content)).toEqual([paragraphs[60], paragraphs[60]]);
    });

    it('rebuilds an older chunk format once and retains custom extensions', async () => {
        await withIndexRoot(async () => {
            const text = 'first line\r\n\r\norchidneedle\r\n\r\nlast line';
            writeFileSync(join(testDir, 'archive.log'), text);
            const original = [...scanFiles(testDir, { extensions: ['log'] })][0];
            const oldFile = { ...original, chunks: [{ ...original.chunks[0], content: text, totalChunks: 1 }] };
            await buildIndexFromScannedFiles(testDir, [oldFile], undefined, ['log']);
            const metaPath = join(getIndexPath(testDir), 'meta.json');
            const meta = JSON.parse(readFileSync(metaPath, 'utf8'));
            delete meta.chunkFormat;
            writeFileSync(metaPath, JSON.stringify(meta));
            sessionDir = resolveSessionPath('new');
            const options = { session: sessionDir, query: 'orchidneedle', path: testDir, topK: 1 };
            expect((await docSearch(options)).results.map(hit => hit.content)).toEqual(['orchidneedle']);
            expect(getIndexMeta(testDir)?.source?.extensions).toEqual(['.log']);
            expect(getIndexMeta(testDir)?.chunks).toBe(3);
            const indexedAt = getIndexMeta(testDir)?.indexedAt;
            await docSearch(options);
            expect(getIndexMeta(testDir)?.indexedAt).toBe(indexedAt);
        });
    });

    it('auto-indexes and searches, returns SessionResult[]', async () => {
        sessionDir = resolveSessionPath('new');

        const result = await docSearch({
            session: sessionDir,
            query: 'async tokio',
            path: testDir,
            topK: 5,
        });

        expect(result.added).toBeGreaterThanOrEqual(1);
        expect(result.results.length).toBeGreaterThanOrEqual(1);
        expect(result.partial).toBe(false);

        const r = result.results[0];
        expect(r.contentType).toBe('extracted');
        expect(r.extractor).toBe('local-index');
        expect(r.url).toMatch(/^file:\/\//);
        expect(r.score).toBeGreaterThan(0);
        expect(r.title).toBeTruthy();
        expect(r.content).toBeTruthy();
        expect(r.origins).toEqual([{ tool: 'local-index', query: 'async tokio' }]);
    });

    it('returns formatted results with correct fields', async () => {
        sessionDir = resolveSessionPath('new');

        const result = await docSearch({
            session: sessionDir,
            query: 'deployment',
            path: testDir,
            topK: 3,
        });

        expect(result.results.length).toBeGreaterThanOrEqual(1);
        const r = result.results[0];
        expect(r).toHaveProperty('url');
        expect(r).toHaveProperty('title');
        expect(r).toHaveProperty('content');
        expect(r).toHaveProperty('contentType', 'extracted');
        expect(r).toHaveProperty('extractor', 'local-index');
        expect(r).toHaveProperty('score');
        expect(r).toHaveProperty('filePath');
        expect(r).toHaveProperty('headings');
        expect(r).toHaveProperty('chunkIndex');
        expect(r.score).toBeGreaterThan(0);
    });

    it('limits results with topK', async () => {
        sessionDir = resolveSessionPath('new');

        const result = await docSearch({
            session: sessionDir,
            query: 'rust', // matches both Async and Sync sections
            path: testDir,
            topK: 1,
        });

        expect(result.results.length).toBeLessThanOrEqual(1);
    });

    it('starts round one with local results and assigns the next web search to round two', async () => {
        sessionDir = resolveSessionPath('new');
        const previousBaseUrl = config.baseUrl;
        const previousExit = process.exitCode;
        const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        config.baseUrl = 'https://searxng.example';
        try {
            await runCli(['doc-search', sessionDir, 'async', '--path', testDir, '--top', '5'], {} as never);
            expect(process.exitCode).toBe(0);
            expect(JSON.parse(String(output.mock.lastCall![0])).data.results.length).toBeGreaterThan(0);
            expect(loadSessionRounds(sessionDir)).toBe(1);
            const localResults = loadSessionResults(sessionDir);
            expect(localResults.every(result => result.origins[0].round === 1)).toBe(true);
            expect(buildPendingReport(localResults, localResults).pending[0].source).toBe('local-index');

            const search = vi.fn().mockResolvedValue({
                query: 'web query', numberOfResults: 1,
                results: [{ url: 'https://example.com/web', title: 'Web', content: 'web content', engine: 'test', category: 'general' }],
                suggestions: [], answers: [], corrections: [], infoboxes: [], unresponsiveEngines: [],
            });
            await runCli(['web query', '--session', sessionDir, '--format', 'json'], { search } as never);
            expect(process.exitCode).toBe(0);
            expect(search).toHaveBeenCalledOnce();
            expect(loadSessionRounds(sessionDir)).toBe(2);
            const results = loadSessionResults(sessionDir);
            expect(results.find(result => result.url === 'https://example.com/web')?.origins[0].round).toBe(2);
            expect(results.filter(result => result.url.startsWith('file:')).every(result => result.origins[0].round === 1)).toBe(true);
        } finally {
            config.baseUrl = previousBaseUrl;
            process.exitCode = previousExit;
            output.mockRestore();
        }
    });

    it('does not allocate a round when local search has no hits', async () => {
        sessionDir = resolveSessionPath('new');
        const previousExit = process.exitCode;
        const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
        try {
            await runCli(['doc-search', sessionDir, 'zzzzzzzzzzzz', '--path', testDir, '--top', '5'], {} as never);
            expect(process.exitCode).toBe(0);
            expect(JSON.parse(String(output.mock.lastCall![0])).data.results).toEqual([]);
            expect(loadSessionRounds(sessionDir)).toBe(0);
        } finally {
            process.exitCode = previousExit;
            output.mockRestore();
        }
    });

    it('does not increment session round', async () => {
        sessionDir = resolveSessionPath('new');

        // First add some web-like results
        appendSessionResults(sessionDir, [
            { url: 'https://example.com', title: 'Web Result', contentType: 'search', origins: [{ tool: 'sxng', query: 'web result' }] },
        ]);

        const roundsBefore = loadSessionRounds(sessionDir);
        expect(roundsBefore).toBe(1); // first add incremented to 1

        // Add local results
        await docSearch({
            session: sessionDir,
            query: 'async',
            path: testDir,
            topK: 5,
        });

        const roundsAfter = loadSessionRounds(sessionDir);
        expect(roundsAfter).toBe(1); // no increment from doc-search
    });

    it('keeps distinct local chunks that share a document title', async () => {
        await withIndexRoot(async () => {
            writeFileSync(join(testDir, 'notes.txt'), [
                'deploy alpha configuration',
                'deploy beta configuration',
                'deploy gamma configuration',
            ].join('\n\n'), 'utf-8');

            const first = await docSearch({
                session: 'local-chunks',
                query: 'deploy',
                path: testDir,
                topK: 5,
            });

            const noteResults = first.results.filter(result => result.filePath === 'notes.txt');
            expect(noteResults.length).toBeGreaterThan(1);
            expect(first.added).toBe(first.results.length);
            const sessionResults = loadSessionResults(first.session);
            expect(sessionResults).toHaveLength(first.results.length);
            expect(sessionResults.filter(result => result.filePath === 'notes.txt'))
                .toHaveLength(noteResults.length);

            const second = await docSearch({
                session: 'local-chunks',
                query: 'deploy',
                path: testDir,
                topK: 5,
            });
            expect(second.added).toBe(0);
        });
    });

    it('refreshes a stale index before searching', async () => {
        await withIndexRoot(async () => {
            const initial = await docSearch({
                session: 'stale-index',
                query: 'tokio',
                path: testDir,
                topK: 5,
            });
            expect(initial.results).toHaveLength(1);

            const metaPath = join(getIndexPath(testDir), 'meta.json');
            const meta = JSON.parse(readFileSync(metaPath, 'utf-8'));
            meta.indexedAt = Date.now() - 31 * 24 * 60 * 60 * 1000;
            writeFileSync(metaPath, JSON.stringify(meta), 'utf-8');
            writeFileSync(join(testDir, 'guide.md'), '# Guide\n\nFresh search content.', 'utf-8');

            const refreshed = await docSearch({
                session: 'stale-index',
                query: 'fresh search',
                path: testDir,
                topK: 5,
            });
            expect(refreshed.results).toHaveLength(1);
        });
    });

    it('rejects empty query', async () => {
        await expect(docSearch({
            session: 'test',
            query: '',
            path: testDir,
            topK: 5,
        })).rejects.toThrow(/Query is empty/i);
    });

    it('rejects path with no indexable files', async () => {
        const emptyDir = mkdtempSync(join(tmpdir(), 'sxng-empty-'));
        try {
            await expect(docSearch({
                session: 'test',
                query: 'anything',
                path: emptyDir,
                topK: 5,
            })).rejects.toThrow(/No indexable files/i);
        } finally {
            rmSync(emptyDir, { recursive: true, force: true });
        }
    });

    it('supports custom field boost', async () => {
        sessionDir = resolveSessionPath('new');

        const result = await docSearch({
            session: sessionDir,
            query: 'tokio',
            path: testDir,
            topK: 5,
            boost: { title: 5, content: 1 },
        });

        expect(result.results.length).toBeGreaterThanOrEqual(1);
        // Result should have a valid score
        expect(result.results[0].score).toBeGreaterThan(0);
    });
});
