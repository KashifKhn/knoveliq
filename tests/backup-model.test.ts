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
