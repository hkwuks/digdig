/**
 * Everything that keeps the pre-rename names working, in one module.
 *
 * Two rules hold this file together, and both exist so that 0.5.0 can delete it
 * with three deletions instead of a hunt:
 *
 * 1. It only ever READS the old world. No directory is moved, no config file is
 *    rewritten, no session record is migrated. Old and new binaries point at the
 *    same code during the transition, so moving a state directory would make a
 *    user's sessions disappear the moment they invoked the other bin name.
 *    Because nothing on disk is transformed, downgrading to 1.3.2 is always safe.
 *
 *
 * Nothing here writes to stdout: stdout carries the JSON envelope an Agent parses.
 */

import { existsSync } from 'fs';
import { config } from './config.js';
import { join } from 'path';

export type DeprecationKind = 'command' | 'state' | 'config';

/** Name of the state directory this version writes. */
export const STATE_DIR_NAME = '.digdig';
/** Name it wrote before the rename. */
export const LEGACY_STATE_DIR_NAME = '.sxng';

const announced = new Set<DeprecationKind>();

/**
 * Report one use of a pre-rename name, at most once per kind per process.
 *
 * Never throws and never changes the exit code: a deprecation notice is not
 * worth failing a search over. A closed stderr is swallowed for the same reason.
 */
export function deprecate(kind: DeprecationKind, message: string): void {
    if (config.suppressDeprecationWarnings || announced.has(kind)) return;
    announced.add(kind);
    try {
        process.stderr.write(`[deprecation] ${message}\n`);
    } catch {
        // stderr is unavailable; saying so would be the only error here.
    }
}

/**
 * The state root in effect: `./.digdig` if it exists, else an existing `./.sxng`,
 * else `./.digdig` for the caller to create.
 *
 * Claiming the legacy directory in place is deliberate — see rule 1 above. The
 * legacy branch is what makes this a one-line reversal at the cut.
 */
export function resolveStateRoot(): string {
    const cwd = process.cwd();
    const current = join(cwd, STATE_DIR_NAME);
    if (existsSync(current)) return current;

    const legacy = join(cwd, LEGACY_STATE_DIR_NAME);
    if (existsSync(legacy)) {
        deprecate(
            'state',
            `${LEGACY_STATE_DIR_NAME}/ is still in use; rename it to ${STATE_DIR_NAME}/ (${LEGACY_STATE_DIR_NAME}/ support is removed in 0.5.0)`,
        );
        return legacy;
    }
    return current;
}

/** `resolveStateRoot()` joined with `segments`, so no caller re-implements it. */
export function resolveStatePath(...segments: string[]): string {
    return join(resolveStateRoot(), ...segments);
}
