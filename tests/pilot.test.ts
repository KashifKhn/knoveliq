import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BACKUP_RESTORE_ENABLED,
  LOCAL_ONLY_PILOT,
  PROVIDER_REQUESTS_ENABLED,
  VAULT_CREATION_FROZEN,
  VAULT_DELETION_FROZEN,
  VAULT_SWITCHING_FROZEN,
} from '../src/pilot.ts';

test('the local-only pilot stays closed until the privacy boundary is fixed', () => {
  assert.equal(LOCAL_ONLY_PILOT, true);
  assert.equal(PROVIDER_REQUESTS_ENABLED, false);
  assert.equal(VAULT_CREATION_FROZEN, true);
  assert.equal(VAULT_SWITCHING_FROZEN, true);
  assert.equal(VAULT_DELETION_FROZEN, true);
  assert.equal(BACKUP_RESTORE_ENABLED, false);
});
