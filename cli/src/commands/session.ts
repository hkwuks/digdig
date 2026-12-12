/**
 * Session management subcommands - list, delete
 */

import { readdirSync, rmSync, statSync } from 'fs';
import { join } from 'path';
import { createErrorEnvelope, createSuccessEnvelope } from '../protocol.js';
import { resolveStatePath } from '../legacy.js';
import { withSessionRead } from '../deep/session-store.js';
import { SessionStateError } from '../deep/session-lock.js';
import { withSessionDelete } from '../deep/session-use.js';
import { loadSessionGraph } from '../deep/session.js';

export interface SessionMeta {
    owner: string;
    description: string;
    createdAt: number;
    updatedAt: number;
    query?: string;
}

/** Default session root directory */
export function getDefaultSessionRoot(): string {
    return resolveStatePath('sessions');
}

/** Load session metadata without creating a missing session. */
export function loadSessionMeta(sessionDir: string): SessionMeta | null {
    return withSessionRead(sessionDir, db => {
        const row = db.prepare("SELECT data FROM session_meta WHERE key = 'meta'").get();
        if (!row) return null;
        try {
            const value = JSON.parse(String(row.data));
            if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid metadata');
            return value as SessionMeta;
        } catch {
            throw new SessionStateError('SESSION_CORRUPTED', `Cannot read session metadata: ${sessionDir}`);
        }
    }) ?? null;
}

/** List all sessions under a root directory */
export function listSessions(rootDir: string): Array<{
    name: string;
    path: string;
    meta: SessionMeta | null;
    rounds: number;
    results: number;
    nodes: number;
    edges: number;
}> {
    try {
        if (!statSync(rootDir).isDirectory()) return [];
    } catch {
        return [];
    }

    const sessions: Array<{
        name: string;
        path: string;
        meta: SessionMeta | null;
        rounds: number;
        results: number;
        nodes: number;
        edges: number;
    }> = [];

    for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;

        const sessionDir = join(rootDir, entry.name);
        const meta = loadSessionMeta(sessionDir);

        const counts = withSessionRead(sessionDir, db => {
            const round = db.prepare("SELECT data FROM session_meta WHERE key = 'rounds'").get();
            const count = db.prepare('SELECT count(*) AS count FROM results').get();
            const graph = db.prepare('SELECT 1 FROM graph_snapshot WHERE id = 1').get();
            return { rounds: round ? Number(JSON.parse(String(round.data))) : 0, results: Number(count?.count ?? 0), hasGraph: Boolean(graph) };
        }) ?? { rounds: 0, results: 0, hasGraph: false };
        const graph = counts.hasGraph ? loadSessionGraph(sessionDir) : undefined;
        sessions.push({ name: entry.name, path: sessionDir, meta, rounds: counts.rounds, results: counts.results, nodes: graph?.order ?? 0, edges: graph?.size ?? 0 });
    }

    return sessions.sort((a, b) => {
        const aTime = a.meta?.updatedAt || a.meta?.createdAt || 0;
        const bTime = b.meta?.updatedAt || b.meta?.createdAt || 0;
        return bTime - aTime;
    });
}

export async function runSessionList(rootDir?: string): Promise<number> {
    const root = rootDir || getDefaultSessionRoot();
    const sessions = listSessions(root);

    const envelope = createSuccessEnvelope({
        sessions: sessions.map(s => ({
            name: s.name,
            path: s.path,
            owner: s.meta?.owner || '',
            description: s.meta?.description || '',
            createdAt: s.meta?.createdAt || 0,
            updatedAt: s.meta?.updatedAt || 0,
            rounds: s.rounds,
            results: s.results,
            nodes: s.nodes,
            edges: s.edges,
        })),
        total: sessions.length,
        root,
    });

    console.log(JSON.stringify(envelope, null, 2));
    return 0;
}

/** Delete sessions by name, or by age with --older <hours> */
export async function runSessionDelete(names: string[], olderInput?: string, rootDir?: string): Promise<number> {
    const root = rootDir || getDefaultSessionRoot();
    const olderHours = olderInput === undefined ? undefined : Number(olderInput);

    if (olderInput !== undefined && (!olderInput.trim() || !Number.isFinite(olderHours) || olderHours! <= 0 || names.length > 0)) {
        console.log(JSON.stringify(createErrorEnvelope('INVALID_ARGUMENT', '--older must be a positive finite number and cannot be combined with session names'), null, 2));
        return 1;
    }

    if (olderHours === undefined && names.length === 0) {
        const envelope = createSuccessEnvelope({ deleted: 0, notFound: [] });
        console.log(JSON.stringify(envelope, null, 2));
        return 0;
    }

    let candidates = names;
    if (olderHours !== undefined) {
        try {
            candidates = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name);
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') candidates = [];
            else {
                console.log(JSON.stringify(createErrorEnvelope('SESSION_STORAGE_ERROR', error instanceof Error ? error.message : String(error)), null, 2));
                return 1;
            }
        }
    }

    const deletedNames: string[] = [];
    const busyNames: string[] = [];
    const failures: Array<{ name: string; message: string }> = [];
    const notFound: string[] = [];

    for (const name of candidates) {
        // Delete only sessions named directly under the configured root.
        if (!name || name.includes('/') || name.includes('\\') || name === '.' || name === '..') {
            notFound.push(name);
            continue;
        }

        const sessionDir = join(root, name);
        try {
            if (olderHours !== undefined) {
                const meta = loadSessionMeta(sessionDir);
                const updatedAt = meta?.updatedAt || meta?.createdAt || 0;
                if (!updatedAt || Date.now() - updatedAt <= olderHours * 3600 * 1000) continue;
            }
            withSessionDelete(sessionDir, () => {
                if (!statSync(sessionDir).isDirectory()) {
                    notFound.push(name);
                    return;
                }
                if (olderHours !== undefined) {
                    const meta = loadSessionMeta(sessionDir);
                    const updatedAt = meta?.updatedAt || meta?.createdAt || 0;
                    if (!updatedAt || Date.now() - updatedAt <= olderHours * 3600 * 1000) return;
                }
                rmSync(sessionDir, { recursive: true, force: true });
                deletedNames.push(name);
            });
        } catch (error) {
            if (error instanceof SessionStateError && error.code === 'SESSION_BUSY') busyNames.push(name);
            else if ((error as NodeJS.ErrnoException).code === 'ENOENT') notFound.push(name);
            else failures.push({ name, message: error instanceof Error ? error.message : String(error) });
        }
    }

    const details = {
        deleted: deletedNames.length, deletedNames, notFound, busyNames, failures,
        ...(olderHours !== undefined ? { olderHours, remaining: candidates.length - deletedNames.length } : {}),
    };
    const envelope = busyNames.length || failures.length
        ? createErrorEnvelope(failures.length ? 'SESSION_STORAGE_ERROR' : 'SESSION_BUSY',
            'Some sessions could not be deleted', { retryable: failures.length === 0, details })
        : createSuccessEnvelope(details);
    console.log(JSON.stringify(envelope, null, 2));
    return notFound.length || busyNames.length || failures.length ? 1 : 0;
}
