import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { chatBranchMessagesQuery, memoryListQuery, messageListQuery, migrations, outboundLogQuery, personaListQuery } from '../src/database/schema.ts';

function open(): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  for (const migration of migrations) db.exec(migration);
  return db;
}

test('latest migrations add the audit log, personas and per-chat persona link', () => {
  const db = open();
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as { name: string }[]).map((row) => row.name);
  assert.ok(tables.includes('outbound_log'));
  assert.ok(tables.includes('personas'));
  assert.ok(tables.includes('memories'));
  const columns = (db.prepare('PRAGMA table_info(chats)').all() as { name: string }[]).map((row) => row.name);
  assert.ok(columns.includes('persona_id'));
  const messageColumns = (db.prepare('PRAGMA table_info(messages)').all() as { name: string }[]).map((row) => row.name);
  assert.ok(messageColumns.includes('retrieved'));
  db.close();
});

test('messages persist retrieved evidence separately from cited evidence', () => {
  const db = open();
  db.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('Chat', 'documents', 1, 1);
  const retrieved = JSON.stringify([{ id: 'S1', documentId: 7, documentName: 'notes.txt', locator: 0, excerpt: 'Quasar', revision: 2 }]);
  db.prepare('INSERT INTO messages (chat_id, role, content, state, restricted, evidence, retrieved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(1, 'assistant', 'Answer', 'complete', 0, '[]', retrieved, 1);
  const rows = db.prepare(messageListQuery).all(1) as { evidence: string; retrieved: string }[];
  assert.equal(rows[0]?.evidence, '[]');
  assert.equal(rows[0]?.retrieved, retrieved);
  db.close();
});

test('branching a chat copies retrieved evidence along with messages', () => {
  const db = open();
  db.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('Source', 'documents', 1, 1);
  const retrieved = JSON.stringify([{ id: 'S1', documentId: 7, documentName: 'notes.txt', locator: 0, excerpt: 'Quasar', revision: 2 }]);
  db.prepare('INSERT INTO messages (chat_id, role, content, state, restricted, evidence, retrieved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(1, 'assistant', 'Answer', 'complete', 0, '[]', retrieved, 1);
  db.prepare('INSERT INTO chats (title, mode, created_at, updated_at) VALUES (?, ?, ?, ?)').run('Branch', 'documents', 2, 2);
  db.prepare(chatBranchMessagesQuery).run(2, 1, 999);
  const rows = db.prepare('SELECT retrieved FROM messages WHERE chat_id = 2').all() as { retrieved: string }[];
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.retrieved, retrieved);
  db.close();
});

test('the outbound log query returns newest attempts with metadata only', () => {
  const db = open();
  const insert = db.prepare('INSERT INTO outbound_log (destination, provider_label, model, digest, outcome, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)');
  insert.run('https://a.example/v1/chat/completions', 'Cloud', 'gpt-mini', 'aaa', 'sent', 200, 1);
  insert.run('https://b.example/v1/chat/completions', 'Test', 'gpt-mini', 'bbb', 'denied', null, 2);
  const rows = db.prepare(outboundLogQuery).all(10) as { destination: string; outcome: string; createdAt: number }[];
  assert.equal(rows.length, 2);
  assert.equal(rows[0]!.outcome, 'denied');
  assert.equal(rows[1]!.outcome, 'sent');
  assert.equal(rows[0]!.createdAt, 2);
  db.close();
});

test('memories list newest first', () => {
  const db = open();
  db.prepare('INSERT INTO memories (body, created_at) VALUES (?, ?)').run('Studying for an exam.', 1);
  db.prepare('INSERT INTO memories (body, created_at) VALUES (?, ?)').run('Prefers concise answers.', 2);
  const rows = db.prepare(memoryListQuery).all() as { body: string }[];
  assert.deepEqual(rows.map((row) => row.body), ['Prefers concise answers.', 'Studying for an exam.']);
  db.close();
});

test('personas list newest first and survive chat links', () => {
  const db = open();
  db.prepare('INSERT INTO personas (name, body, created_at) VALUES (?, ?, ?)').run('Tutor', 'Be Socratic.', 1);
  db.prepare('INSERT INTO personas (name, body, created_at) VALUES (?, ?, ?)').run('Editor', 'Be concise.', 2);
  const personas = db.prepare(personaListQuery).all() as { id: number; name: string }[];
  assert.deepEqual(personas.map((row) => row.name), ['Editor', 'Tutor']);
  db.prepare('INSERT INTO chats (title, mode, created_at, updated_at, persona_id) VALUES (?, ?, ?, ?, ?)').run('Chat', 'general', 1, 1, personas[0]!.id);
  const stored = db.prepare('SELECT persona_id AS personaId FROM chats WHERE title = ?').get('Chat') as { personaId: number };
  assert.equal(stored.personaId, personas[0]!.id);
  db.close();
});
