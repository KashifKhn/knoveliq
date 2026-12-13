import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { searchDocuments, workspaceSchema } from '../src/database/schema.ts';
import { keywordQuery } from '../src/features/library/text.ts';

function search() {
  const db = new DatabaseSync(':memory:');
  db.exec(workspaceSchema);
  const insert = db.prepare('INSERT INTO documents (name, body, original, hash) VALUES (?, ?, ?, ?)');
  insert.run('identifiers.txt', 'Reference AUD-0068 and INV-2025-0042. The exact phrase is "zircon margin".', Uint8Array.of(65), 'h1');
  insert.run('other.txt', 'AUD is mentioned here, and 0068 is a number, but not together.', Uint8Array.of(66), 'h2');
  return db;
}

test('preserves an exact hyphenated identifier instead of matching its parts', (t) => {
  const db = search();
  t.after(() => db.close());
  assert.equal(keywordQuery('AUD-0068'), '"AUD 0068"');
  assert.deepEqual(db.prepare(searchDocuments).all(keywordQuery('AUD-0068')).map((row) => row.name), ['identifiers.txt']);
});

test('preserves an explicit quoted phrase', (t) => {
  const db = search();
  t.after(() => db.close());
  assert.equal(keywordQuery('"zircon margin"'), '"zircon margin"');
  assert.deepEqual(db.prepare(searchDocuments).all(keywordQuery('"zircon margin"')).map((row) => row.name), ['identifiers.txt']);
});

test('puts an exact identifier ahead of loose term matches in a mixed question', (t) => {
  const db = search();
  t.after(() => db.close());
  const built = keywordQuery('what is AUD-0068');
  assert.match(built, /^"AUD 0068"/);
  assert.deepEqual(db.prepare(searchDocuments).all(built).map((row) => row.name), ['identifiers.txt', 'other.txt']);
});

test('still broadens natural-language queries with quoted OR terms', (t) => {
  const db = search();
  t.after(() => db.close());
  assert.equal(keywordQuery('zircon margin'), '"zircon" OR "margin"');
  assert.equal(keywordQuery('a  b'), '"a" OR "b"');
  assert.equal(keywordQuery('*:"'), '');
  assert.equal(db.prepare(searchDocuments).all(keywordQuery('zircon margin')).length, 1);
});
