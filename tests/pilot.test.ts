import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BACKUP_RESTORE_ENABLED,
  PROVIDER_REQUESTS_ENABLED,
  VAULT_CREATION_FROZEN,
  VAULT_DELETION_FROZEN,
  VAULT_SWITCHING_FROZEN,
} from '../src/pilot.ts';

test('providers, vaults and restore are enabled for the current build', () => {
  assert.equal(PROVIDER_REQUESTS_ENABLED, true);
  assert.equal(VAULT_CREATION_FROZEN, false);
  assert.equal(VAULT_SWITCHING_FROZEN, false);
  assert.equal(VAULT_DELETION_FROZEN, false);
  assert.equal(BACKUP_RESTORE_ENABLED, true);
});
