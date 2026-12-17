import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bumpVaultEpoch, currentVaultEpoch } from '../src/database/vault-epoch.ts';

test('switching bumps the vault epoch', () => {
  const start = currentVaultEpoch();
  bumpVaultEpoch();
  assert.equal(currentVaultEpoch(), start + 1);
  bumpVaultEpoch();
  assert.equal(currentVaultEpoch(), start + 2);
});
