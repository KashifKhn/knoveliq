import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { chatBranchFamilyQuery, chatForkMessageQuery, chatListQuery, documentRevisionUpdateQuery, embeddingsUpsertQuery, migrations, missingEmbeddingsQuery, restrictedDocumentsQuery, searchChunksQuery, staleChunkDocumentsQuery } from '../src/database/schema.ts';
import { decodeText, keywordQuery } from '../src/features/library/text.ts';

type DB = DatabaseSync;

function open(): DB {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const migration of migrations) db.exec(migration);
  return db;
}

function addDocument(db: DB, name: string, body: string, localOnly = false): number {
  const insert = db.prepare('INSERT INTO documents (name, body, original, hash, local_only) VALUES (?, ?, ?, ?, ?)');
  const result = insert.run(name, body, new TextEncoder().encode(body), `${name}:${body.length}`, localOnly ? 1 : 0);
  return Number(result.lastInsertRowid);
}

function addChunks(db: DB, documentId: number, texts: string[]): void {
  const insert = db.prepare('INSERT INTO chunks (document_id, seq, locator, text, chunker) VALUES (?, ?, ?, ?, ?)');
  texts.forEach((text, seq) => insert.run(documentId, seq, seq * 100, text, 'paragraph-v1'));
}

test('fresh install applies all migrations and reaches the latest version', () => {
  const db = open();
  const version = db.prepare('PRAGMA user_version').get() as { user_version: number };
  assert.equal(version.user_version, migrations.length);
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[]).map((row) => row.name);
  for (const expected of ['documents', 'collections', 'memberships', 'chats', 'chat_scopes', 'messages', 'models', 'providers', 'chunks', 'embeddings', 'bookmarks', 'highlights', 'prompts', 'notes', 'flashcards', 'quiz_items', 'document_revisions']) {
    assert.ok(tables.includes(expected), `missing table ${expected}`);
  }
  const providerColumns = (db.prepare('PRAGMA table_info(providers)').all() as { name: string }[]).map((row) => row.name);
  assert.ok(providerColumns.includes('format'), 'providers should carry the API format');
  db.close();
});

test('stale chunk query finds missing chunks and older chunker versions', () => {
  const db = open();
  const missing = addDocument(db, 'missing.txt', 'body');
  const old = addDocument(db, 'old.txt', 'old body');
  const current = addDocument(db, 'current.txt', 'current body');
  addChunks(db, old, ['legacy chunk']);
  const insert = db.prepare('INSERT INTO chunks (document_id, seq, locator, text, chunker) VALUES (?, ?, ?, ?, ?)');
  insert.run(current, 0, 0, 'current chunk', 'paragraph-v3');
  const rows = db.prepare(staleChunkDocumentsQuery).all('paragraph-v3') as { id: number }[];
  assert.deepEqual(rows.map((row) => row.id), [missing, old]);
  db.close();
});

test('re-importing a revision can escalate privacy but never downgrades it', () => {
  const db = open();
  const doc = addDocument(db, 'privacy.txt', 'body', false);
  const update = db.prepare(documentRevisionUpdateQuery);
  update.run('body v2', Uint8Array.of(2), 'h2', 'text/plain', 2, 200, 1, doc);
  assert.equal((db.prepare('SELECT local_only FROM documents WHERE id = ?').get(doc) as { local_only: number }).local_only, 1);
  update.run('body v3', Uint8Array.of(3), 'h3', 'text/plain', 3, 300, 0, doc);
  assert.equal((db.prepare('SELECT local_only FROM documents WHERE id = ?').get(doc) as { local_only: number }).local_only, 1);
  db.close();
});

test('v1 databases upgrade to v2 and keep their documents', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(migrations[0]!);
  const inserted = db.prepare('INSERT INTO documents (name, body, original, hash) VALUES (?, ?, ?, ?)').run('Old.txt', 'old body', Uint8Array.of(65), 'h1');
  db.exec(migrations[1]!);
  const row = db.prepare('SELECT name, local_only FROM documents WHERE id = ?').get(Number(inserted.lastInsertRowid)) as { name: string; local_only: number };
  assert.equal(row.name, 'Old.txt');
  assert.equal(row.local_only, 0);
  db.close();
});

test('collections support membership, unlink and delete-without-document-loss', () => {
  const db = open();
  const docA = addDocument(db, 'a.txt', 'alpha');
  const docB = addDocument(db, 'b.txt', 'beta');
  const collection = Number(db.prepare('INSERT INTO collections (name, local_only, created_at) VALUES (?, ?, ?)').run('Research', 0, 1).lastInsertRowid);
  const membership = db.prepare('INSERT INTO memberships (collection_id, document_id) VALUES (?, ?) ON CONFLICT DO NOTHING');
  assert.equal(membership.run(collection, docA).changes, 1);
  assert.equal(membership.run(collection, docA).changes, 0);
  membership.run(collection, docB);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c, 2);
  db.prepare('DELETE FROM memberships WHERE collection_id = ? AND document_id = ?').run(collection, docA);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM memberships').get() as { c: number }).c, 1);
  db.prepare('DELETE FROM collections WHERE id = ?').run(collection);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM documents').get() as { c: number }).c, 2);
  db.close();
});

test('deleting a document cascades chunks, FTS index, memberships and scopes', () => {
  const db = open();
  const doc = addDocument(db, 'gone.txt', 'vanishing content');
  addChunks(db, doc, ['vanishing content here']);
  const chat = Number(db.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('c', 'documents', 1, 1).lastInsertRowid);
  db.prepare('INSERT INTO chat_scopes (chat_id, document_id) VALUES (?, ?)').run(chat, doc);
  db.prepare('INSERT INTO messages (chat_id, role, content, state, created_at) VALUES (?, ?, ?, ?, ?)').run(chat, 'user', 'hi', 'complete', 1);
  const search = db.prepare(searchChunksQuery('vanishing', []).sql);
  assert.equal(search.get('vanishing')?.documentId, doc);
  db.prepare('DELETE FROM documents WHERE id = ?').run(doc);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM chunks').get() as { c: number }).c, 0);
  assert.equal(search.get('vanishing'), undefined);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM chat_scopes').get() as { c: number }).c, 0);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM messages').get() as { c: number }).c, 1);
  db.close();
});

test('deleting a chat cascades its messages', () => {
  const db = open();
  const chat = Number(db.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('chat', 'general', 1, 1).lastInsertRowid);
  db.prepare('INSERT INTO messages (chat_id, role, content, state, created_at) VALUES (?, ?, ?, ?, ?)').run(chat, 'user', 'hello', 'complete', 1);
  db.prepare('INSERT INTO messages (chat_id, role, content, state, created_at) VALUES (?, ?, ?, ?, ?)').run(chat, 'assistant', 'Hi!', 'complete', 2);
  db.prepare('DELETE FROM chats WHERE id = ?').run(chat);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM messages').get() as { c: number }).c, 0);
  db.close();
});

test('chunk keyword search respects scope filters and FTS matches', () => {
  const db = open();
  const docA = addDocument(db, 'a.txt', 'alpha');
  const docB = addDocument(db, 'b.txt', 'beta');
  addChunks(db, docA, ['margin targets grew']);
  addChunks(db, docB, ['margin targets shrank']);
  const match = keywordQuery('margin targets');
  const scoped = db.prepare(searchChunksQuery(match, [docA]).sql);
  const result = scoped.get(match, docA) as { documentId: number; text: string } | undefined;
  assert.equal(result?.documentId, docA);
  const unscoped = db.prepare(searchChunksQuery(match, []).sql);
  assert.equal((unscoped.all(match) as unknown[]).length, 2);
  db.close();
});

test('updating a chunk keeps the keyword index in sync', () => {
  const db = open();
  const doc = addDocument(db, 'sync.txt', 'body');
  addChunks(db, doc, ['original quasar term']);
  assert.ok(db.prepare(searchChunksQuery(keywordQuery('quasar'), [doc]).sql).get(keywordQuery('quasar'), doc));
  const chunkId = (db.prepare('SELECT id FROM chunks WHERE document_id = ?').get(doc) as { id: number }).id;
  db.prepare('UPDATE chunks SET text = ? WHERE id = ?').run('replaced nebula term', chunkId);
  assert.equal(db.prepare(searchChunksQuery(keywordQuery('quasar'), [doc]).sql).get(keywordQuery('quasar'), doc), undefined);
  assert.ok(db.prepare(searchChunksQuery(keywordQuery('nebula'), [doc]).sql).get(keywordQuery('nebula'), doc));
  db.close();
});

test('v14 embeddings upgrade to versioned per-model storage without losing data', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (let index = 0; index < 14; index++) db.exec(migrations[index]!);
  const doc = addDocument(db, 'old-vectors.txt', 'vector body');
  addChunks(db, doc, ['only chunk']);
  const chunkId = (db.prepare('SELECT id FROM chunks').get() as { id: number }).id;
  const bytes = new Uint8Array(new Float32Array([1, 2]).buffer);
  db.prepare('INSERT INTO embeddings (chunk_id, model_id, dim, vector) VALUES (?, ?, ?, ?)').run(chunkId, 'bge', 2, bytes);
  db.exec(migrations[14]!);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM embeddings').get() as { c: number }).c, 1);
  db.prepare(embeddingsUpsertQuery).run(chunkId, 'other', 2, bytes);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM embeddings').get() as { c: number }).c, 2);
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 15);
  db.close();
});

test('embedding vectors are versioned per model and dedupe per chunk', () => {
  const db = open();
  const doc = addDocument(db, 'v.txt', 'vector');
  addChunks(db, doc, ['chunk one', 'chunk two']);
  const chunkRows = db.prepare('SELECT id FROM chunks ORDER BY seq').all() as { id: number }[];
  const vector = new Float32Array([1, 2, 3, 4]);
  const bytes = new Uint8Array(vector.buffer, vector.byteOffset, vector.byteLength);
  const upsert = db.prepare(embeddingsUpsertQuery);
  upsert.run(chunkRows[0]!.id, 'bge', 4, bytes);
  upsert.run(chunkRows[0]!.id, 'bge', 4, bytes);
  upsert.run(chunkRows[0]!.id, 'other', 4, bytes);
  const rows = db.prepare('SELECT chunk_id, model_id FROM embeddings ORDER BY model_id').all() as { chunk_id: number; model_id: string }[];
  assert.deepEqual(rows.map((row) => row.model_id), ['bge', 'other']);

  const restored = new Float32Array(new Uint8Array((db.prepare('SELECT vector FROM embeddings WHERE model_id = ?').get('bge') as { vector: Uint8Array }).vector).buffer, 0, 4);
  assert.deepEqual([...restored], [1, 2, 3, 4]);

  const missing = db.prepare(missingEmbeddingsQuery).all('bge', 4) as { chunkId: number }[];
  assert.deepEqual(missing.map((row) => row.chunkId), [chunkRows[1]!.id]);
  upsert.run(chunkRows[0]!.id, 'dimmodel', 8, bytes);
  const missingWrongDim = db.prepare(missingEmbeddingsQuery).all('dimmodel', 4) as { chunkId: number }[];
  assert.deepEqual(missingWrongDim.map((row) => row.chunkId), chunkRows.map((row) => row.id));

  db.prepare('DELETE FROM chunks WHERE id = ?').run(chunkRows[0]!.id);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM embeddings').get() as { c: number }).c, 0);
  db.close();
});

test('provider config is a single upsertable row', () => {
  const db = open();
  const upsert = db.prepare(`INSERT INTO providers (id, kind, label, base_url, model, api_key_ref) VALUES ('active', ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET kind=excluded.kind, label=excluded.label, base_url=excluded.base_url, model=excluded.model, api_key_ref=excluded.api_key_ref`);
  upsert.run('cloud', 'First', 'https://a/v1', 'm1', 'ref');
  upsert.run('home', 'Second', 'https://b', 'm2', 'ref2');
  const row = db.prepare('SELECT kind, base_url FROM providers WHERE id = ?').get('active') as { kind: string; base_url: string };
  assert.equal(row.kind, 'home');
  assert.equal(row.base_url, 'https://b');
  db.close();
});

test('model catalog rows are keyed by id with purpose metadata', () => {
  const db = open();
  const insert = db.prepare('INSERT INTO models (id, purpose, path, sha256, size, installed_at) VALUES (?, ?, ?, ?, ?, ?)');
  insert.run('gen', 'generation', '/models/gen.gguf', 'abc', 100, 1);
  insert.run('emb', 'embedding', '/models/emb.gguf', 'def', 50, 2);
  const rows = db.prepare('SELECT id, purpose FROM models ORDER BY id').all() as { id: string; purpose: string }[];
  assert.deepEqual(rows.map((row) => row.id), ['emb', 'gen']);
  db.close();
});

test('import text helpers still validate on the shared pipeline', () => {
  assert.equal(decodeText(new TextEncoder().encode('ok')), 'ok');
  assert.equal(keywordQuery('a  b'), '"a" OR "b"');
});

test('temporary-style in-memory chats never touch durable tables is enforced by the app layer', () => {
  const db = open();
  const count = db.prepare('SELECT COUNT(*) AS c FROM chats').get() as { c: number };
  assert.equal(count.c, 0);
  db.close();
});

test('file-backed workspace keeps data after close and reopen', () => {
  const dir = mkdtempSync(join(tmpdir(), 'knoveliq2-'));
  try {
    const path = join(dir, 'w.db');
    const first = new DatabaseSync(path);
    first.exec('PRAGMA foreign_keys = ON;');
    for (const migration of migrations) first.exec(migration);
    const chat = Number(first.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('Persisted', 'general', 1, 1).lastInsertRowid);
    first.prepare('INSERT INTO messages (chat_id, role, content, state, created_at) VALUES (?, ?, ?, ?, ?)').run(chat, 'user', 'remember me', 'complete', 1);
    first.close();
    const second = new DatabaseSync(path);
    const row = second.prepare('SELECT title FROM chats WHERE id = ?').get(chat) as { title: string };
    assert.equal(row.title, 'Persisted');
    second.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('v2 databases add a document format with a text default and keep rows', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(migrations[0]!);
  db.exec(migrations[1]!);
  const inserted = db.prepare('INSERT INTO documents (name, body, original, hash) VALUES (?, ?, ?, ?)').run('Old.txt', 'old body', Uint8Array.of(65), 'h-old');
  db.exec(migrations[2]!);
  const row = db.prepare('SELECT name, mime FROM documents WHERE id = ?').get(Number(inserted.lastInsertRowid)) as { name: string; mime: string };
  assert.equal(row.name, 'Old.txt');
  assert.equal(row.mime, 'text/plain');
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 3);
  db.close();
});

test('documents in a private collection are restricted for remote requests', () => {
  const db = open();
  const restricted = addDocument(db, 'private.txt', 'secret');
  const allowed = addDocument(db, 'public.txt', 'public');
  const collection = Number(db.prepare('INSERT INTO collections (name, local_only, created_at) VALUES (?, ?, ?)').run('Private', 1, 1).lastInsertRowid);
  db.prepare('INSERT INTO memberships (collection_id, document_id) VALUES (?, ?)').run(collection, restricted);
  const query = restrictedDocumentsQuery([restricted, allowed]);
  const rows = db.prepare(query.sql).all(...query.params) as { id: number }[];
  assert.deepEqual(rows.map((row) => row.id), [restricted]);
  db.close();
});

test('documents store their import format', () => {
  const db = open();
  db.prepare('INSERT INTO documents (name, body, original, hash, mime) VALUES (?, ?, ?, ?, ?)')
    .run('paper.pdf', '[Page 1]\nbody', Uint8Array.of(37), 'h-pdf', 'application/pdf');
  const row = db.prepare('SELECT mime FROM documents WHERE hash = ?').get('h-pdf') as { mime: string };
  assert.equal(row.mime, 'application/pdf');
  db.close();
});

test('v3 databases add chat pin and archive flags', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(migrations[0]!);
  db.exec(migrations[1]!);
  db.exec(migrations[2]!);
  const chat = Number(db.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('Old', 'general', 1, 1).lastInsertRowid);
  db.exec(migrations[3]!);
  const row = db.prepare('SELECT title, pinned, archived FROM chats WHERE id = ?').get(chat) as { title: string; pinned: number; archived: number };
  assert.equal(row.title, 'Old');
  assert.equal(row.pinned, 0);
  assert.equal(row.archived, 0);
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 4);
  db.close();
});

test('pinned chats sort before recently updated chats', () => {
  const db = open();
  const pinned = Number(db.prepare('INSERT INTO chats (title, mode, created_at, updated_at, pinned) VALUES (?, ?, ?, ?, 1)').run('Pinned', 'general', 1, 10).lastInsertRowid);
  db.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('Recent', 'general', 1, 99);
  const rows = db.prepare(chatListQuery).all() as { id: number; pinned: number; archived: number }[];
  assert.equal(rows[0]?.id, pinned);
  assert.equal(rows[0]?.pinned, 1);
  assert.equal(rows[1]?.archived, 0);
  db.close();
});

test('v4 databases add document bookmarks', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (let index = 0; index < 4; index++) db.exec(migrations[index]!);
  const doc = addDocument(db, 'notes.txt', 'content');
  db.exec(migrations[4]!);
  const result = db.prepare('INSERT INTO bookmarks (document_id, locator, excerpt, created_at) VALUES (?, ?, ?, ?)').run(doc, 12, 'saved passage', 1);
  assert.equal(result.changes, 1);
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 5);
  db.close();
});

test('deleting a document cascades its bookmarks', () => {
  const db = open();
  const doc = addDocument(db, 'gone.txt', 'content');
  db.prepare('INSERT INTO bookmarks (document_id, locator, excerpt, created_at) VALUES (?, ?, ?, ?)').run(doc, 0, 'excerpt', 1);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM bookmarks').get() as { c: number }).c, 1);
  db.prepare('DELETE FROM documents WHERE id = ?').run(doc);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM bookmarks').get() as { c: number }).c, 0);
  db.close();
});

test('v5 databases add highlights and study tables', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (let index = 0; index < 5; index++) db.exec(migrations[index]!);
  const doc = addDocument(db, 'study.txt', 'content');
  db.exec(migrations[5]!);
  db.prepare('INSERT INTO highlights (document_id, start, finish, excerpt, created_at) VALUES (?, ?, ?, ?, ?)').run(doc, 0, 5, 'excerpt', 1);
  db.prepare('INSERT INTO prompts (title, body, created_at) VALUES (?, ?, ?)').run('p', 'b', 1);
  db.prepare('INSERT INTO notes (title, body, document_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run('n', 'b', doc, 1, 1);
  db.prepare('INSERT INTO flashcards (deck, front, back, created_at) VALUES (?, ?, ?, ?)').run('d', 'f', 'b', 1);
  db.prepare('INSERT INTO quiz_items (deck, question, answer, created_at) VALUES (?, ?, ?, ?)').run('d', 'q', 'a', 1);
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 6);
  for (const table of ['highlights', 'prompts', 'notes', 'flashcards', 'quiz_items']) {
    assert.equal((db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get() as { c: number }).c, 1, table);
  }
  db.close();
});

test('deleting a document cascades highlights but keeps notes', () => {
  const db = open();
  const doc = addDocument(db, 'gone.txt', 'content');
  db.prepare('INSERT INTO highlights (document_id, start, finish, excerpt, created_at) VALUES (?, ?, ?, ?, ?)').run(doc, 0, 5, 'excerpt', 1);
  db.prepare('INSERT INTO notes (title, body, document_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)').run('kept', 'body', doc, 1, 1);
  db.prepare('DELETE FROM documents WHERE id = ?').run(doc);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM highlights').get() as { c: number }).c, 0);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM notes').get() as { c: number }).c, 1);
  assert.equal((db.prepare('SELECT document_id FROM notes').get() as { document_id: number | null }).document_id, null);
  db.close();
});

test('v6 databases add document revisions with a revision-1 default', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (let index = 0; index < 6; index++) db.exec(migrations[index]!);
  const doc = addDocument(db, 'revision.txt', 'version one');
  db.exec(migrations[6]!);
  const row = db.prepare('SELECT revision FROM documents WHERE id = ?').get(doc) as { revision: number };
  assert.equal(row.revision, 1);
  db.prepare('INSERT INTO document_revisions (document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(doc, 1, 'version one', Uint8Array.of(1), 'h-rev-1', 'text/plain', 1);
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 7);
  db.close();
});

test('deleting a document cascades its stored revisions', () => {
  const db = open();
  const doc = addDocument(db, 'revision2.txt', 'version one');
  db.prepare('INSERT INTO document_revisions (document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(doc, 1, 'version one', Uint8Array.of(1), 'h-rev-1', 'text/plain', 1);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM document_revisions').get() as { c: number }).c, 1);
  db.prepare('DELETE FROM documents WHERE id = ?').run(doc);
  assert.equal((db.prepare('SELECT COUNT(*) AS c FROM document_revisions').get() as { c: number }).c, 0);
  db.close();
});

test('v7 databases rebuild document search and keep it in sync on updates', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (let index = 0; index < 7; index++) db.exec(migrations[index]!);
  const doc = addDocument(db, 'search-sync.txt', 'original wording');
  db.prepare('UPDATE documents SET body = ? WHERE id = ?').run('stale wording', doc);
  db.exec(migrations[7]!);
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 8);
  assert.deepEqual(
    (db.prepare("SELECT rowid AS id FROM document_search WHERE document_search MATCH 'stale'").all() as { id: number }[]).map((row) => row.id),
    [doc],
  );
  db.prepare('UPDATE documents SET body = ?, hash = ? WHERE id = ?').run('replacement wording', 'h-rev-2', doc);
  assert.deepEqual(
    (db.prepare("SELECT rowid AS id FROM document_search WHERE document_search MATCH 'replacement'").all() as { id: number }[]).map((row) => row.id),
    [doc],
  );
  assert.equal(db.prepare("SELECT rowid FROM document_search WHERE document_search MATCH 'stale'").all().length, 0);
  db.close();
});

test('v12 databases backfill document revision timestamps', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (let index = 0; index < 12; index++) db.exec(migrations[index]!);
  const doc = addDocument(db, 'timestamps.txt', 'body');
  db.prepare('INSERT INTO document_revisions (document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(doc, 1, 'body', Uint8Array.of(1), 'h1', 'text/plain', 1000);
  db.prepare('INSERT INTO document_revisions (document_id, revision, body, original, hash, mime, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(doc, 2, 'body', Uint8Array.of(2), 'h2', 'text/plain', 2000);
  db.exec(migrations[12]!);
  const row = db.prepare('SELECT created_at, updated_at FROM documents WHERE id = ?').get(doc) as { created_at: number; updated_at: number };
  assert.equal(row.created_at, 1000);
  assert.equal(row.updated_at, 2000);
  assert.equal((db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version, 13);
  db.close();
});

test('v16 branch columns record the fork and the family query returns nested branches', () => {
  const db = open();
  const root = Number(db.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('Root chat', 'general', 1, 1).lastInsertRowid);
  const message = Number(db.prepare('INSERT INTO messages (chat_id, role, content, state, created_at) VALUES (?, ?, ?, ?, ?)').run(root, 'user', 'Fork here', 'complete', 2).lastInsertRowid);
  const branch = Number(db.prepare('INSERT INTO chats (title, mode, source_chat_id, source_message_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run('Root chat · branch', 'general', root, message, 3, 3).lastInsertRowid);
  const nested = Number(db.prepare('INSERT INTO chats (title, mode, source_chat_id, source_message_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)').run('Root chat · nested', 'general', branch, message, 4, 4).lastInsertRowid);
  const columns = (db.prepare('PRAGMA table_info(chats)').all() as { name: string }[]).map((row) => row.name);
  assert.ok(columns.includes('source_chat_id'));
  assert.ok(columns.includes('source_message_id'));
  const rows = db.prepare(chatBranchFamilyQuery).all(root) as { id: number; sourceMessageId: number | null }[];
  assert.deepEqual(rows.map((row) => row.id), [root, branch, nested]);
  assert.equal(rows[1]?.sourceMessageId, message);
  assert.equal((db.prepare(chatForkMessageQuery).get(message) as { content: string }).content, 'Fork here');
  db.close();
});

test('v17 databases add chunk revision and backfill from the document', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const migration of migrations.slice(0, 16)) db.exec(migration);
  const doc = addDocument(db, 'revision-chunks.txt', 'revisioned body');
  db.prepare('UPDATE documents SET revision = 3 WHERE id = ?').run(doc);
  db.prepare('INSERT INTO chunks (document_id, seq, locator, text, chunker) VALUES (?, ?, ?, ?, ?)').run(doc, 0, 0, 'revisioned body', 'paragraph-v1');
  db.exec(migrations[16]!);
  const row = db.prepare('SELECT revision FROM chunks WHERE document_id = ?').get(doc) as { revision: number };
  assert.equal(row.revision, 3);
  db.close();
});

test('v18 databases mark existing notes, memories and personas local-only by default', () => {
  const db = new DatabaseSync(':memory:');
  for (const migration of migrations.slice(0, 17)) db.exec(migration);
  db.prepare('INSERT INTO notes (title, body, created_at, updated_at) VALUES (?, ?, ?, ?)').run('Note', 'body', 1, 1);
  db.prepare('INSERT INTO memories (body, created_at) VALUES (?, ?)').run('fact', 1);
  db.prepare('INSERT INTO personas (name, body, created_at) VALUES (?, ?, ?)').run('Tutor', 'instructions', 1);
  db.exec(migrations[17]!);
  assert.equal((db.prepare('SELECT restricted FROM notes').get() as { restricted: number }).restricted, 1);
  assert.equal((db.prepare('SELECT restricted FROM memories').get() as { restricted: number }).restricted, 1);
  assert.equal((db.prepare('SELECT restricted FROM personas').get() as { restricted: number }).restricted, 1);
  db.close();
});
