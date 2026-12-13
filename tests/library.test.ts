import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { searchDocuments, workspaceSchema } from '../src/database/schema.ts';
import { decodeText, keywordQuery, MAX_TEXT_BYTES, WorkspaceError } from '../src/features/library/text.ts';

test('imports UTF-8 with optional BOM and preserves non-ASCII text', () => {
  assert.equal(decodeText(new TextEncoder().encode('\uFEFFCafé — 100%\r\n日本語')), 'Café — 100%\r\n日本語');
});

test('rejects malformed, binary, blank and oversized files', () => {
  for (const file of [Uint8Array.of(0xff), Uint8Array.of(65, 0, 65), Uint8Array.of(32), new Uint8Array(MAX_TEXT_BYTES + 1)]) {
    assert.throws(() => decodeText(file), WorkspaceError);
  }
});

test('index matches names and body with literal terms and deduplicates exact originals', (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(workspaceSchema);
  const insert = db.prepare('INSERT INTO documents (name, body, original, hash) VALUES (?, ?, ?, ?) ON CONFLICT(hash) DO NOTHING');
  const bytes = new TextEncoder().encode('Project updates cover margin targets.');
  assert.equal(insert.run('Planning.txt', decodeText(bytes), bytes, 'unique').changes, 1);
  assert.equal(insert.run('Duplicate.txt', decodeText(bytes), bytes, 'unique').changes, 0);
  insert.run('Second.txt', 'This document discusses only margins.', Uint8Array.of(65), 'other');
  const search = db.prepare(searchDocuments);
  const result = search.get(keywordQuery('Planning: margin "targets"'));
  assert.equal(result?.name, 'Planning.txt');
  assert.match(String(result?.excerpt), /margin targets/);
  assert.match(keywordQuery('margin OR discussions'), /"OR"/);
  assert.equal(search.all(keywordQuery('margin discusses')).length, 2);
  assert.equal(search.all(keywordQuery('what was the margin target')).length, 1);
  assert.equal(keywordQuery('*:"'), '');
  db.exec('DELETE FROM documents WHERE id = 1');
  assert.equal(search.all(keywordQuery('targets')).length, 0);
});

test('committed imports survive reopen and rolled back imports leave no index entries', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'knoveliq-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, 'test.db');
  const db = new DatabaseSync(path);
  db.exec(workspaceSchema);
  const insert = db.prepare('INSERT INTO documents (name, body, original, hash) VALUES (?, ?, ?, ?)');
  insert.run('First.txt', 'confirmed record', Uint8Array.of(65), 'first');
  db.exec('BEGIN');
  insert.run('Second.txt', 'interrupted record', Uint8Array.of(66), 'second');
  db.close();

  const reopened = new DatabaseSync(path);
  try {
    const search = reopened.prepare(searchDocuments);
    assert.equal(search.get(keywordQuery('confirmed'))?.name, 'First.txt');
    assert.equal(search.get(keywordQuery('interrupted')), undefined);
  } finally {
    reopened.close();
  }
});
