import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BACKUP_KEYS, isBackup } from '../src/features/backup/model.ts';

function validBackup(): Record<string, unknown> {
  const tables: Record<string, unknown> = {};
  for (const key of BACKUP_KEYS) tables[key] = [];
  return { magic: 'knoveliq-content-v1', createdAt: new Date().toISOString(), tables };
}

test('a complete content backup is accepted', () => {
  assert.equal(isBackup(validBackup()), true);
});

test('backups missing newly required tables are rejected', () => {
  const backup = validBackup();
  delete (backup.tables as Record<string, unknown>).memories;
  assert.equal(isBackup(backup), false);
});

test('wrong magic or non-object input is rejected', () => {
  const backup = validBackup();
  backup.magic = 'something-else';
  assert.equal(isBackup(backup), false);
  assert.equal(isBackup(null), false);
  assert.equal(isBackup('string'), false);
});

test('a malformed row is rejected before restore can mutate data', () => {
  const backup = validBackup();
  (backup.tables as Record<string, unknown>).documents = [{ id: 1, name: 'only a name' }];
  assert.equal(isBackup(backup), false);
});

test('branch source columns are accepted when present', () => {
  const backup = validBackup();
  (backup.tables as Record<string, unknown>).chats = [{
    id: 1, title: 'Branch', mode: 'general', model_id: null, persona_id: null,
    created_at: 1, updated_at: 1, pinned: 0, archived: 0, source_chat_id: 2, source_message_id: 3,
  }];
  assert.equal(isBackup(backup), true);
});

test('a wrongly typed message row is rejected', () => {
  const backup = validBackup();
  (backup.tables as Record<string, unknown>).messages = [{
    id: 1, chat_id: 1, role: 'user', content: 42, state: 'complete', model: null,
    destination: null, restricted: 0, evidence: '[]', retrieved: '[]', created_at: 1,
  }];
  assert.equal(isBackup(backup), false);
});
