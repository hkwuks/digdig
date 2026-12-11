import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { join, basename } from 'path';
import { tmpdir } from 'os';
import { search } from '@orama/orama';
import { buildIndexFromScannedFiles, getIndexMeta, getIndexPath, hasIndex, loadIndexSnapshot, refreshIndex } from '../../src/deep/local-doc/indexer.js';
import { scanFiles } from '../../src/deep/local-doc/scanner.js';

const fault = vi.hoisted(() => ({ enabled: false }));
vi.mock('fs', async importOriginal => {
  const fs = await importOriginal<typeof import('fs')>();
  return {
    ...fs,
    writeFileSync: (...args: Parameters<typeof fs.writeFileSync>) => {
      const name = basename(String(args[0]));
      if (fault.enabled && (name === 'meta.json' || name === 'meta.json.tmp')) {
        fault.enabled = false;
        fs.writeFileSync(args[0], '{');
        throw new Error('simulated interrupted metadata write');
      }
      return fs.writeFileSync(...args);
    },
  };
});

describe('metadata recovery', () => {
  const cwd = process.cwd();
  let dir = '';
  afterEach(() => {
    fault.enabled = false;
    process.chdir(cwd);
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('preserves custom extensions after metadata writing is interrupted', async () => {
    dir = mkdtempSync(join(tmpdir(), 'digdig-metadata-recovery-'));
    process.chdir(dir);
    const docs = join(dir, 'docs');
    mkdirSync(docs);
    writeFileSync(join(docs, 'note.log'), 'original searchable text');
    await buildIndexFromScannedFiles(docs, scanFiles(docs, { extensions: ['log'] }), undefined, ['log']);
    const before = readFileSync(join(getIndexPath(docs), 'meta.json'), 'utf8');
    writeFileSync(join(docs, 'note.log'), 'updated recoveryuniquetoken text');
    fault.enabled = true;
    await expect(refreshIndex(docs)).rejects.toThrow('simulated interrupted metadata write');
    expect(hasIndex(docs)).toBe(false);
    expect(readFileSync(join(getIndexPath(docs), 'meta.json'), 'utf8')).toBe(before);
    await refreshIndex(docs);
    expect(getIndexMeta(docs)?.source?.extensions).toEqual(['.log']);
    const snapshot = await loadIndexSnapshot(docs);
    expect((await search(snapshot.db, { term: 'recoveryuniquetoken', mode: 'fulltext' })).hits).toHaveLength(1);
  });
});
