import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'fs';
import { spawn, type ChildProcess } from 'child_process';
import { join, resolve } from 'path';
import { tmpdir } from 'os';
import { pathToFileURL } from 'url';
import { DatabaseSync } from 'node:sqlite';
import { buildIndexFromScannedFiles, getIndexPath, hasIndex, loadIndexSnapshot, refreshIndex } from '../../src/deep/local-doc/indexer.js';
import { scanFiles } from '../../src/deep/local-doc/scanner.js';
import { runDocIndex } from '../../src/commands/doc-index.js';

describe('local index cross-process coordination', () => {
  const cwd = process.cwd();
  let dir = '';
  let worker: ChildProcess | undefined;
  afterEach(async () => {
    if (worker && worker.exitCode === null && worker.signalCode === null) {
      const exiting = new Promise<void>(r => worker!.once('exit', () => r()));
      worker.kill();
      await exiting;
    }
    worker = undefined;
    process.chdir(cwd);
    if (dir) rmSync(dir, { recursive: true, force: true });
  });

  it('excludes another writer while permitting a prior snapshot until the holder exits', async () => {
    dir = mkdtempSync(join(tmpdir(), 'digdig-index-lock-'));
    process.chdir(dir);
    const docs = join(dir, 'docs');
    mkdirSync(docs);
    writeFileSync(join(docs, 'note.md'), '# Title\n\nsearchable words here');
    await buildIndexFromScannedFiles(docs, scanFiles(docs));
    const moduleUrl = pathToFileURL(resolve(cwd, 'dist/deep/local-doc/indexer.js')).href;
    const program = `import { buildIndexFromScannedFiles } from ${JSON.stringify(moduleUrl)};
      const files = { [Symbol.iterator]() { return { next() {
        process.stdout.write('locked\\n');
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 30000);
        return { done: true };
      }} }};
      await buildIndexFromScannedFiles(process.argv[1], files);`;
    worker = spawn(process.execPath, ['--input-type=module', '-e', program, docs], { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] });
    const child = worker;
    await new Promise<void>((res, rej) => {
      const timer = setTimeout(() => rej(new Error('worker did not acquire lock')), 10000);
      child.stdout!.once('data', () => { clearTimeout(timer); res(); });
      child.once('error', error => { clearTimeout(timer); rej(error); });
      child.once('exit', code => { clearTimeout(timer); rej(new Error(`worker exited early: ${code}`)); });
    });
    await expect(refreshIndex(docs)).rejects.toMatchObject({ code: 'INDEX_BUSY' });
    await expect(loadIndexSnapshot(docs)).resolves.toBeDefined();
    const oldLog = console.log;
    const outputs: string[] = [];
    console.log = value => outputs.push(String(value));
    try { expect(await runDocIndex({ path: docs })).toBe(1); } finally { console.log = oldLog; }
    expect(outputs.join('')).toContain('INDEX_BUSY');
    const exiting = new Promise<void>(r => child.once('exit', () => r()));
    child.kill();
    await exiting;
    worker = undefined;
    await expect(refreshIndex(docs)).resolves.toBeDefined();
    await expect(loadIndexSnapshot(docs)).resolves.toBeDefined();
  }, 20000);

  it('recognizes an interrupted write and rebuilds instead of reading a mixed generation', async () => {
    dir = mkdtempSync(join(tmpdir(), 'digdig-index-recovery-'));
    process.chdir(dir);
    const docs = join(dir, 'docs');
    mkdirSync(docs);
    writeFileSync(join(docs, 'note.md'), '# Title\n\nsearchable words here');
    await buildIndexFromScannedFiles(docs, scanFiles(docs));
    const index = getIndexPath(docs);
    writeFileSync(join(index, '.updating'), 'incomplete');
    writeFileSync(join(index, 'index.json'), 'incomplete');
    expect(hasIndex(docs)).toBe(false);
    await expect(loadIndexSnapshot(docs)).rejects.toThrow('incomplete');
    await refreshIndex(docs);
    expect(existsSync(join(index, '.updating'))).toBe(false);
    await expect(loadIndexSnapshot(docs)).resolves.toBeDefined();
  });

  it('does not publish while a snapshot is being read', async () => {
    dir = mkdtempSync(join(tmpdir(), 'digdig-index-snapshot-'));
    process.chdir(dir);
    const docs = join(dir, 'docs');
    mkdirSync(docs);
    writeFileSync(join(docs, 'note.md'), '# Title\n\nsearchable words here');
    await buildIndexFromScannedFiles(docs, scanFiles(docs));
    const guard = new DatabaseSync(join(getIndexPath(docs), '.snapshot-lock.sqlite'), { timeout: 0 });
    try {
      guard.exec('BEGIN');
      guard.prepare('SELECT name FROM sqlite_master LIMIT 1').get();
      await expect(loadIndexSnapshot(docs)).resolves.toBeDefined();
      await expect(buildIndexFromScannedFiles(docs, scanFiles(docs))).rejects.toMatchObject({ code: 'INDEX_BUSY' });
      expect(existsSync(join(getIndexPath(docs), '.updating'))).toBe(false);
    } finally { guard.close(); }
    await expect(loadIndexSnapshot(docs)).resolves.toBeDefined();
  });
});
