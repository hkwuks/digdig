import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { basename, dirname, join, resolve } from 'node:path';
import { classifySqliteError } from './session-lock.js';

type Leases = Map<string, DatabaseSync>;
const context = new AsyncLocalStorage<Leases>();
const deleting = new Set<string>();

function identity(sessionDir: string): string {
    const path = resolve(sessionDir);
    let canonical: string;
    try { canonical = realpathSync.native(path); }
    catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        try { canonical = join(realpathSync.native(dirname(path)), basename(path)); }
        catch (parentError) {
            if ((parentError as NodeJS.ErrnoException).code !== 'ENOENT') throw parentError;
            canonical = path;
        }
    }
    return process.platform === 'win32' ? canonical.toLowerCase() : canonical;
}

function openLease(key: string, begin: 'BEGIN' | 'BEGIN IMMEDIATE' | 'BEGIN EXCLUSIVE'): DatabaseSync | undefined {
    const parent = dirname(key);
    if (!existsSync(parent)) return undefined;
    const hash = createHash('sha256').update(key).digest('hex');
    const db = new DatabaseSync(join(parent, `.digdig-session-${hash}.sqlite`), { timeout: 0 });
    try {
        db.exec(begin);
        if (begin === 'BEGIN') db.prepare('SELECT name FROM sqlite_master LIMIT 1').get();
        return db;
    } catch (error) {
        db.close();
        throw classifySqliteError(error);
    }
}

/** Hold each resolved session until the whole asynchronous action has finished. */
export async function withSessionContext<T>(action: () => Promise<T>): Promise<T> {
    if (context.getStore()) return action();
    const leases: Leases = new Map();
    return context.run(leases, async () => {
        try { return await action(); }
        finally { for (const lease of leases.values()) lease.close(); }
    });
}

export function holdSession(sessionDir: string): void {
    const leases = context.getStore();
    if (!leases) return;
    const key = identity(sessionDir);
    if (leases.has(key)) return;
    const lease = openLease(key, 'BEGIN');
    if (lease) leases.set(key, lease);
}

/** Protect direct synchronous storage calls even when no command context exists. */
export function withSessionUse<T>(sessionDir: string, action: () => T, readOnly = false): T {
    const key = identity(sessionDir);
    if (context.getStore()?.has(key) || (readOnly && deleting.has(key))) return action();
    const lease = openLease(key, 'BEGIN');
    try { return action(); } finally { lease?.close(); }
}

/** Reserve one extractor per session without blocking ordinary session use. */
export async function withSessionExtraction<T>(sessionDir: string, action: () => Promise<T>): Promise<T> {
    const lease = openLease(identity(sessionDir), 'BEGIN IMMEDIATE');
    try { return await action(); } finally { lease?.close(); }
}

export function withSessionDelete<T>(sessionDir: string, action: () => T): T {
    const key = identity(sessionDir);
    const lease = openLease(key, 'BEGIN EXCLUSIVE');
    if (!lease) return action();
    deleting.add(key);
    try { return action(); }
    finally { deleting.delete(key); lease.close(); }
}
