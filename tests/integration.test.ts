import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { documentRevisionUpdateQuery, embeddingsUpsertQuery, migrations, missingEmbeddingsQuery } from '../src/database/schema.ts';
import { decryptBackup, encryptBackup } from '../src/features/backup/crypto.ts';
import { isBackup, type BackupData } from '../src/features/backup/model.ts';
import { readBackupTables, restoreTables, type BackupQuery, type RestoreSql } from '../src/features/backup/tables.ts';
import { chunkText } from '../src/rag/chunker.ts';
import { analyzeCitations } from '../src/rag/staleness.ts';
import type { Evidence } from '../src/rag/citations.ts';

function open(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const migration of migrations) db.exec(migration);
  return db;
}

function backupQuery(db: DatabaseSync): BackupQuery {
  return async function query<T>(sql: string): Promise<T[]> {
    return db.prepare(sql).all() as T[];
  };
}

function restoreRunner(db: DatabaseSync): RestoreSql {
  return async function run(sql, ...params) {
    db.prepare(sql).run(...params);
  };
}

const deterministic = async (length: number) => Uint8Array.from({ length }, (_, index) => (index * 13 + 5) & 0xff);

function seedContent(db: DatabaseSync): void {
  db.prepare('INSERT INTO personas (id, name, body, restricted, created_at) VALUES (?, ?, ?, ?, ?)').run(1, 'Tutor', 'Be concise.', 0, 10);
  db.prepare('INSERT INTO memories (id, body, restricted, created_at) VALUES (?, ?, ?, ?)').run(1, 'Studies physics.', 1, 11);
  db.prepare('INSERT INTO documents (id, name, body, original, hash, local_only, mime, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(1, 'handbook.txt', 'Policy text about local-only documents.', new Uint8Array([1, 2, 3]), 'hash-1', 1, 'text/plain', 2, 100, 200);
  db.prepare('INSERT INTO document_revisions (id, document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(1, 1, 1, 'Earlier handbook text.', new Uint8Array([9, 8]), 'hash-0', 'text/plain', 50);
  db.prepare('INSERT INTO collections (id, name, local_only, created_at) VALUES (?, ?, ?, ?)').run(1, 'Private notes', 1, 60);
  db.prepare('INSERT INTO memberships (collection_id, document_id) VALUES (?, ?)').run(1, 1);
  db.prepare('INSERT INTO chats (id, title, mode, model_id, persona_id, created_at, updated_at, pinned, archived, source_chat_id, source_message_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(1, 'Grounded chat', 'documents', 'smollm', 1, 70, 71, 1, 0, null, null);
  db.prepare('INSERT INTO chat_scopes (chat_id, document_id, collection_id) VALUES (?, ?, ?)').run(1, 1, 1);
  db.prepare('INSERT INTO messages (id, chat_id, role, content, state, model, destination, restricted, evidence, retrieved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(1, 1, 'assistant', 'Policy is local-only. [S1]', 'complete', 'smollm', 'local', 1, '[{"id":"S1"}]', '[{"id":"S1"}]', 72);
  db.prepare('INSERT INTO bookmarks (id, document_id, locator, excerpt, created_at) VALUES (?, ?, ?, ?, ?)').run(1, 1, 0, 'Policy text', 73);
  db.prepare('INSERT INTO highlights (id, document_id, start, finish, excerpt, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(1, 1, 0, 6, 'Policy', 74);
  db.prepare('INSERT INTO prompts (id, title, body, created_at) VALUES (?, ?, ?, ?)').run(1, 'Explain', 'Explain simply.', 75);
  db.prepare('INSERT INTO notes (id, title, body, document_id, restricted, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(1, 'Summary', 'Short note.', 1, 0, 76, 77);
  db.prepare('INSERT INTO flashcards (id, deck, front, back, created_at) VALUES (?, ?, ?, ?, ?)').run(1, 'Basics', 'Q?', 'A.', 78);
  db.prepare('INSERT INTO quiz_items (id, deck, question, answer, created_at) VALUES (?, ?, ?, ?, ?)').run(1, 'Basics', 'Q?', 'A.', 79);
}

test('encrypted backup round-trip restores every content table and doubles as replace', async () => {
  const source = open();
  seedContent(source);
  const tables = await readBackupTables(backupQuery(source));
  const data: BackupData = { magic: 'knoveliq-content-v1', createdAt: new Date().toISOString(), tables };
  assert.equal(isBackup(data), true);

  const envelope = await encryptBackup(JSON.stringify(data), 'correct horse battery staple', deterministic);
  const decoded = JSON.parse(await decryptBackup(envelope, 'correct horse battery staple')) as unknown;
  assert.equal(isBackup(decoded), true);
  const restored = decoded as BackupData;

  const target = open();
  target.prepare('INSERT INTO documents (id, name, body, original, hash, local_only, mime, revision, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(99, 'stale.txt', 'Should be replaced.', new Uint8Array([0]), 'stale', 0, 'text/plain', 1, 1, 1);
  await restoreTables(restoreRunner(target), restored.tables);

  const after = await readBackupTables(backupQuery(target));
  assert.deepEqual(after, tables);
  const search = target.prepare("SELECT name FROM document_search WHERE document_search MATCH 'policy'").all() as { name: string }[];
  assert.deepEqual(search.map((row) => row.name), ['handbook.txt']);
  const chunks = target.prepare('SELECT text FROM chunks WHERE document_id = 1').all() as { text: string }[];
  assert.ok(chunks.length > 0);
  assert.ok(chunks.some((chunk) => chunk.text.includes('local-only')));
  const evidence = JSON.parse((target.prepare('SELECT evidence FROM messages WHERE id = 1').get() as { evidence: string }).evidence) as Evidence[];
  assert.equal(evidence[0]?.id, 'S1');

  source.close();
  target.close();
});

test('embedding reindex selects only chunks missing the current model and dimension', () => {
  const db = open();
  const body = 'Local retrieval stays on device. '.repeat(80);
  const doc = Number(db.prepare('INSERT INTO documents (name, body, original, hash, local_only) VALUES (?, ?, ?, ?, ?)')
    .run('long.txt', body, new TextEncoder().encode(body), 'long-hash', 0).lastInsertRowid);
  const chunks = chunkText(body);
  assert.ok(chunks.length > 1);
  const insert = db.prepare('INSERT INTO chunks (document_id, seq, locator, text, chunker, revision) VALUES (?, ?, ?, ?, ?, ?)');
  chunks.forEach((chunk) => insert.run(doc, chunk.seq, chunk.locator, chunk.text, 'paragraph-v3', 1));
  const rows = db.prepare('SELECT id, locator, text FROM chunks WHERE document_id = ? ORDER BY seq').all(doc) as { id: number; locator: number; text: string }[];
  for (const row of rows) assert.equal(body.slice(row.locator, row.locator + row.text.length), row.text);

  const vector = new Float32Array([1, 0, 0, 0]);
  const bytes = new Uint8Array(vector.buffer, vector.byteOffset, vector.byteLength);
  const upsert = db.prepare(embeddingsUpsertQuery);
  upsert.run(rows[0]!.id, 'bge', 4, bytes);
  upsert.run(rows[1]!.id, 'bge', 8, bytes);
  const missing = db.prepare(missingEmbeddingsQuery).all('bge', 4) as { chunkId: number }[];
  assert.deepEqual(missing.map((row) => row.chunkId), rows.slice(1).map((row) => row.id));

  upsert.run(rows[1]!.id, 'bge', 4, bytes);
  for (const row of rows.slice(2)) upsert.run(row.id, 'bge', 4, bytes);
  assert.equal((db.prepare(missingEmbeddingsQuery).all('bge', 4) as { chunkId: number }[]).length, 0);
  db.close();
});

test('citation staleness follows document revision updates in the database', () => {
  const db = open();
  const doc = Number(db.prepare('INSERT INTO documents (name, body, original, hash, local_only, revision) VALUES (?, ?, ?, ?, ?, 1)')
    .run('notes.txt', 'Original body', new Uint8Array([1]), 'notes-1', 0).lastInsertRowid);
  const cited: Evidence = { id: 'S1', documentId: doc, documentName: 'notes.txt', locator: 0, excerpt: 'Original', revision: 1 };
  const revisionOf = () => new Map([[doc, (db.prepare('SELECT revision FROM documents WHERE id = ?').get(doc) as { revision: number }).revision]]);
  assert.equal(analyzeCitations([cited], revisionOf()).stale, false);

  db.prepare(documentRevisionUpdateQuery).run('Updated body', new Uint8Array([2]), 'notes-2', 'text/plain', 2, 200, 0, doc);
  const health = analyzeCitations([cited], revisionOf());
  assert.equal(health.stale, true);
  assert.deepEqual(health.staleNames, ['notes.txt']);
  const conflict = analyzeCitations([cited, { ...cited, id: 'S2', revision: 2 }], revisionOf());
  assert.equal(conflict.conflicting, true);
  db.close();
});
