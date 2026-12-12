import { afterEach, describe, expect, it, vi } from 'vitest';
import { rmSync, statSync } from 'fs';
import { runSessionDelete } from '../../src/commands/session.js';

vi.mock('fs', async importOriginal => ({
    ...await importOriginal<typeof import('fs')>(),
    existsSync: vi.fn(() => false),
    readFileSync: vi.fn(() => JSON.stringify({ updatedAt: Date.now() - 7200000 })),
    readdirSync: vi.fn(() => [{ name: 'old', isDirectory: () => true }]),
    statSync: vi.fn(() => ({ isDirectory: () => true })),
    rmSync: vi.fn(),
}));
vi.mock('../../src/deep/session-store.js', () => ({
    withSessionRead: (_: unknown, action: (db: unknown) => unknown) => action({
        prepare: (sql: string) => ({
            get: () => sql.includes("'meta'")
                ? { data: JSON.stringify({ updatedAt: Date.now() - 7200000 }) }
                : sql.includes('count(*)') ? { count: 0 } : undefined,
        }),
    }),
}));

describe('session deletion arguments', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each(['-1', '0', 'abc', '-1junk', 'Infinity', ' '])('rejects %s before deletion', async value => {
        const remove = vi.mocked(rmSync);
        remove.mockClear();
        vi.spyOn(console, 'log').mockImplementation(() => {});
        expect(await runSessionDelete([], value, '/mock')).toBe(1);
        expect(remove).not.toHaveBeenCalled();
    });

    it('rejects names combined with an age', async () => {
        const remove = vi.mocked(rmSync);
        remove.mockClear();
        vi.spyOn(console, 'log').mockImplementation(() => {});
        expect(await runSessionDelete(['old'], '1', '/mock')).toBe(1);
        expect(remove).not.toHaveBeenCalled();
    });

    it('accepts a positive fractional age', async () => {
        const remove = vi.mocked(rmSync);
        remove.mockClear();
        vi.spyOn(console, 'log').mockImplementation(() => {});
        const code = await runSessionDelete([], '0.5', '/mock');
        expect(code, JSON.stringify(vi.mocked(console.log).mock.calls)).toBe(0);
        expect(remove).toHaveBeenCalledOnce();
    });

    it('reports access errors instead of claiming the session does not exist', async () => {
        vi.mocked(statSync).mockImplementationOnce(() => { throw Object.assign(new Error('access denied'), { code: 'EACCES' }); });
        const output = vi.spyOn(console, 'log').mockImplementation(() => {});
        expect(await runSessionDelete(['old'], undefined, '/mock')).toBe(1);
        expect(JSON.parse(String(output.mock.lastCall![0]))).toMatchObject({
            status: 'error', error: { code: 'SESSION_STORAGE_ERROR', details: { notFound: [], failures: [{ name: 'old' }] } },
        });
    });
});
