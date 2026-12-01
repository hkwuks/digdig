/**
 * The rename's compatibility layer: new name wins silently, old name still works
 * and says so once, and nothing about the user's files is ever rewritten.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync, rmSync, statSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { deprecate, resolveStateRoot, resolveStatePath } from '../../src/legacy.js';

import { config, resolveConfigPath } from '../../src/config.js';

describe('legacy compatibility layer', () => {
    let dir: string;
    const previousSuppression = config.suppressDeprecationWarnings;

    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'digdig-legacy-'));
        config.suppressDeprecationWarnings = false;
        // The announce-once set survives within a process, and vitest runs every
        // test in this file in one process, so clear it by re-importing nothing:
        // instead, use a distinct kind per assertion below where it matters.
        vi.restoreAllMocks();
    });

    afterEach(() => {
        config.suppressDeprecationWarnings = previousSuppression;
        rmSync(dir, { recursive: true, force: true });
        vi.restoreAllMocks();
    });

    describe('state root', () => {
        it('uses .digdig when nothing exists yet', () => {
            vi.spyOn(process, 'cwd').mockReturnValue(dir);
            expect(resolveStateRoot()).toBe(join(dir, '.digdig'));
        });

        it('prefers an existing .digdig over an existing .sxng without a notice', () => {
            mkdirSync(join(dir, '.digdig'));
            mkdirSync(join(dir, '.sxng'));
            vi.spyOn(process, 'cwd').mockReturnValue(dir);
            const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

            expect(resolveStateRoot()).toBe(join(dir, '.digdig'));
            expect(write).not.toHaveBeenCalled();
        });

        it('claims an existing .sxng in place, and only reports it once', () => {
            const legacy = join(dir, '.sxng');
            mkdirSync(join(legacy, 'sessions'), { recursive: true });
            writeFileSync(join(legacy, 'sessions', 'keep.json'), '{"keep":true}');
            vi.spyOn(process, 'cwd').mockReturnValue(dir);
            const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

            expect(resolveStateRoot()).toBe(legacy);
            expect(resolveStatePath('sessions')).toBe(join(legacy, 'sessions'));
            expect(resolveStateRoot()).toBe(legacy);

            const notices = write.mock.calls.map(call => String(call[0])).filter(line => line.includes('[deprecation]'));
            expect(notices).toHaveLength(1);
            expect(notices[0]).toContain('0.5.0');
            // Claiming in place means not touching it: the file is still there, unmoved.
            expect(readdirSync(legacy)).toEqual(['sessions']);
            expect(statSync(join(legacy, 'sessions', 'keep.json')).size).toBeGreaterThan(0);
        });
    });

    describe('config path', () => {
        it('prefers ./digdig.config.json over ./sxng.config.json without a notice', () => {
            writeFileSync(join(dir, 'digdig.config.json'), '{}');
            writeFileSync(join(dir, 'sxng.config.json'), '{}');
            vi.spyOn(process, 'cwd').mockReturnValue(dir);
            const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

            expect(resolveConfigPath()).toBe(join(dir, 'digdig.config.json'));
            expect(write).not.toHaveBeenCalled();
        });

        it('selects the old project file when it is the only one present', () => {
            writeFileSync(join(dir, 'sxng.config.json'), '{}');
            vi.spyOn(process, 'cwd').mockReturnValue(dir);
            expect(resolveConfigPath()).toBe(join(dir, 'sxng.config.json'));
        });
    });

    describe('notice delivery', () => {
        it('writes to stderr, never stdout', () => {
            const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
            const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);

            // A kind already announced above may be swallowed; assert the channel,
            // not the count, which the announce-once rule owns.
            deprecate('command', 'test notice');

            expect(out).not.toHaveBeenCalled();
            for (const call of err.mock.calls) {
                expect(String(call[0])).not.toContain('"status"');
            }
        });

        it('silences rename notices when the file setting is enabled', () => {
            config.suppressDeprecationWarnings = true;
            const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
            deprecate('config', 'old config');
            expect(err).not.toHaveBeenCalled();
        });
    });
});
