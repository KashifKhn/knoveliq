import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BACKUP_RESTORE_ENABLED,
  LOCAL_ONLY_PILOT,
  MODEL_DOWNLOADS_ALLOWED,
  PROVIDER_REQUESTS_ENABLED,
  VAULT_CREATION_FROZEN,
  VAULT_DELETION_FROZEN,
  VAULT_SWITCHING_FROZEN,
} from '../src/pilot.ts';

test('pilot flags keep remote and vault lifecycle features contained', () => {
  assert.equal(LOCAL_ONLY_PILOT, true);
  assert.equal(PROVIDER_REQUESTS_ENABLED, !LOCAL_ONLY_PILOT);
  assert.equal(VAULT_CREATION_FROZEN, LOCAL_ONLY_PILOT);
  assert.equal(VAULT_SWITCHING_FROZEN, LOCAL_ONLY_PILOT);
  assert.equal(VAULT_DELETION_FROZEN, LOCAL_ONLY_PILOT);
  assert.equal(BACKUP_RESTORE_ENABLED, !LOCAL_ONLY_PILOT);
});

test('explicit model downloads remain enabled for the local-only pilot', () => {
  assert.equal(MODEL_DOWNLOADS_ALLOWED, true);
});
