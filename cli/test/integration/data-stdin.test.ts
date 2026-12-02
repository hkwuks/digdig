/**
 * `--data-stdin` through a real pipe.
 *
 * The unit tests swap `readFileSync`, which proves the branch but not the
 * plumbing. This one feeds a real process, because "reads stdin" is exactly the
 * claim that a mock cannot make.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'fs/promises';
import { existsSync } from 'fs';
import { spawn } from 'child_process';
import { join, resolve } from 'path';
import { tmpdir } from 'os';
import { loadSessionResults } from '../../src/deep/session.js';

const cli = resolve('dist/index.js');

let home: string;
let session: string;

beforeAll(async () => {
    if (!existsSync(cli)) throw new Error(`build first: ${cli} is missing (run npm run build in cli/)`);
    home = await mkdtemp(join(tmpdir(), 'dg-stdin-e2e-'));
    session = join(home, 'session');
});
afterAll(async () => { await rm(home, { recursive: true, force: true }); });

function run(cmd: string, args: string[], stdin?: string): Promise<{ stdout: string; stderr: string; code: number }> {
    const child = spawn(process.execPath, [cmd, ...args], {
        stdio: ['pipe', 'pipe', 'pipe'],
        env: { ...process.env, HOME: home, USERPROFILE: home },
    });
    const out: Buffer[] = [];
    const err: Buffer[] = [];
    child.stdout.on('data', chunk => out.push(chunk));
    child.stderr.on('data', chunk => err.push(chunk));
    child.stdin.end(stdin ?? '');
    return new Promise((resolveRun, reject) => {
        const timer = setTimeout(() => { child.kill(); reject(new Error('timeout')); }, 60_000);
        child.once('error', reject);
        child.once('close', code => {
            clearTimeout(timer);
            resolveRun({ stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8'), code: code ?? 0 });
        });
    });
}

describe('session commands with piped input', () => {
    it('lists only pending extraction candidates while keeping the import receipt short', async () => {
        const target = join(home, 'extraction-candidates');
        const first = {
            url: 'https://example.test/first',
            title: 'First',
            excerpt: 'A sufficiently long search excerpt. '.repeat(10),
            tool: 'fixture',
            query: 'test',
        };
        const second = { ...first, url: 'https://example.test/second', title: 'Second' };
        const added = await run(cli, ['results-add', target, '--kind', 'search', '--data-stdin'], JSON.stringify([first, second]));
        expect(added.code).toBe(0);
        expect(JSON.parse(added.stdout).data).toMatchObject({ added: 2, pendingExtraction: 2 });
        expect(added.stdout).not.toContain(first.url);

        const before = loadSessionResults(target);
        const listing = await run(cli, ['results-pending', target, '--limit', '1']);
        expect(listing.code, listing.stderr || listing.stdout).toBe(0);
        expect(JSON.parse(listing.stdout).data).toEqual({
            totalPendingExtraction: 2,
            results: [{ id: before[0].id, title: first.title, url: first.url, excerpt: first.excerpt.slice(0, 200) }],
        });
        expect(loadSessionResults(target)).toEqual(before);
        const extracted = await run(cli, ['results-add', target, '--kind', 'extracted', '--data-stdin'], JSON.stringify([{
            ...first, content: 'Verified page body.', extractor: 'fixture',
        }]));
        expect(extracted.code).toBe(0);
        expect(JSON.parse((await run(cli, ['results-pending', target])).stdout).data).toMatchObject({
            totalPendingExtraction: 1,
            results: [{ url: second.url }],
        });
        const invalid = await run(cli, ['results-pending', target, '--limit', '0']);
        expect(invalid.code).toBe(1);
        expect(JSON.parse(invalid.stdout).error.code).toBe('INVALID_LIMIT');

        const missing = join(home, 'no-extraction-candidates');
        expect(JSON.parse((await run(cli, ['results-pending', missing])).stdout).data).toEqual({
            totalPendingExtraction: 0, results: [],
        });
        expect(existsSync(missing)).toBe(false);
    }, 20_000);

    it('reports post-approval pending counts without sending the old review list', async () => {
        const target = join(home, 'approval-count');
        const records = Array.from({ length: 30 }, (_, index) => ({
            url: 'https://example.test/approval/' + index,
            title: 'Approval result ' + index,
            content: 'Verified fixture body ' + index,
            extractor: 'fixture',
            tool: 'fixture',
            query: 'review',
        }));
        const added = await run(cli, ['results-add', target, '--kind', 'extracted', '--data-stdin'], JSON.stringify(records));
        expect(added.code).toBe(0);
        const [{ id, revision }] = loadSessionResults(target);
        const response = await run(cli, ['--session', target, '--quality', '--approve-stdin'], JSON.stringify([{ id, revision }]));
        expect(response.code, response.stderr || response.stdout).toBe(0);
        const { data } = JSON.parse(response.stdout);
        expect(data).toMatchObject({ approved: 1, total: 30, totalPending: 29 });
        expect(data).not.toHaveProperty('facts');
        expect(data.selectedResults).toHaveLength(1);
        expect(loadSessionResults(target).filter(result => result.status === 'pending')).toHaveLength(29);
    }, 20_000);

    it('imports piped records and verifies evidence from stdin', async () => {
        const payload = JSON.stringify([{
            url: 'https://example.com/pipe',
            title: 'Piped Article',
            content: 'Body delivered through a pipe.',
            extractor: 'exa',
            tool: 'exa',
            query: 'piped query',
        }]);

        const added = await run(cli, ['results-add', session, '--kind', 'extracted', '--data-stdin'], payload);
        expect(added.code).toBe(0);
        const envelope = JSON.parse(added.stdout);
        expect(envelope.status).toBe('ok');
        expect(envelope.data).toMatchObject({ added: 1, pendingApproval: 1 });

        // The record is in the session, not merely reported as imported.
        const qualityArgs = ['--session', session, '--quality', '--format', 'json'];
        const quality = JSON.parse((await run(cli, qualityArgs)).stdout);
        expect(JSON.stringify(quality)).toContain('https://example.com/pipe');

        const { id, revision } = quality.data.pending[0];
        const approval = await run(cli, [...qualityArgs, '--approve-stdin'], JSON.stringify([{ id, revision }]));
        expect(approval.code).toBe(0);
        expect(JSON.parse(approval.stdout).data).toMatchObject({ approved: 1 });
        expect(JSON.parse((await run(cli, qualityArgs)).stdout).data.pending).toHaveLength(0);

        const claim = await run(cli, ['claim-add', session, '--claim-stdin'], JSON.stringify({ text: 'Body delivered through a pipe.' }));
        expect(claim.code).toBe(0);
        const claimId = JSON.parse(claim.stdout).data.claims[0].id;
        const verify = ['evidence-verify', session, '--claim-id', claimId, '--stance', 'support', '--reason', 'Exact quote'];
        const evidence = JSON.stringify({ resultId: id, quote: 'Body', charStart: 0, charEnd: 4 });
        const verified = await run(cli, [...verify, '--evidence-stdin'], evidence);
        expect(verified.code, verified.stderr || verified.stdout).toBe(0);
        expect(JSON.parse(verified.stdout).data).toMatchObject({ evidence: { claimId }, verdict: { stance: 'support' } });

        const missing = await run(cli, verify);
        expect(JSON.parse(missing.stdout).error.code).toBe('MISSING_JSON_INPUT');
        const both = await run(cli, [...verify, '--evidence-file', 'evidence.json', '--evidence-stdin'], evidence);
        expect(JSON.parse(both.stdout).error.code).toBe('MULTIPLE_JSON_INPUTS');
    }, 60_000);

    it('keeps origins from a provider tool and a host-only search in the same session', async () => {
        const research = join(home, 'multi-tool');
        const url = 'https://example.org/shared';
        const origins = [
            { tool: 'tavily', query: 'original search' },
            { tool: 'host-web-search', query: 'follow-up search' },
        ];
        for (const { tool, query } of origins) {
            const imported = await run(cli, [
                'results-add', research, '--kind', 'search', '--tool', tool, '--query', query, '--data-stdin',
            ], JSON.stringify([{ url, title: 'Shared source', excerpt: 'Discovery snippet.' }]));
            expect(imported.code).toBe(0);
            expect(JSON.parse(imported.stdout).data).toMatchObject({ total: 1, pendingExtraction: 1 });
        }
        const records = loadSessionResults(research);
        expect(records).toHaveLength(1);
        expect(records[0].origins).toEqual(expect.arrayContaining(origins.map(origin => expect.objectContaining(origin))));
    }, 60_000);

    it('fails before touching the session when stdin is empty', async () => {
        const empty = await run(cli, ['results-add', join(home, 'never-created'), '--kind', 'search', '--data-stdin'], '');
        expect(empty.code).toBe(1);
        expect(JSON.parse(empty.stdout).error.code).toBe('STDIN_EMPTY');
        expect(existsSync(join(home, 'never-created'))).toBe(false);
    }, 60_000);
});
