import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vaultBiometricKey, vaultLockKeys, vaultSecretKeys, vaultThrottleKey } from '../src/database/vault-keys.ts';

test('the default vault keeps the legacy lock keys for migration', () => {
  assert.deepEqual(vaultLockKeys('default'), {
    enabled: 'knoveliq.lock.enabled',
    credential: 'knoveliq.lock.credential',
    salt: 'knoveliq.lock.salt',
    hash: 'knoveliq.lock.hash',
  });
  assert.equal(vaultBiometricKey('default'), 'knoveliq.biometric.enabled');
  assert.equal(vaultThrottleKey('default'), 'knoveliq.lock.throttle');
});

test('additional vaults use isolated lock and biometric keys', () => {
  const keys = vaultLockKeys('alpha');
  assert.equal(keys.enabled, 'knoveliq.lock.alpha.enabled');
  assert.equal(keys.credential, 'knoveliq.lock.alpha.credential');
  assert.equal(keys.salt, 'knoveliq.lock.alpha.salt');
  assert.equal(keys.hash, 'knoveliq.lock.alpha.hash');
  assert.equal(vaultBiometricKey('alpha'), 'knoveliq.biometric.alpha.enabled');
  assert.equal(vaultThrottleKey('alpha'), 'knoveliq.lock.alpha.throttle');
  assert.notDeepEqual(vaultLockKeys('alpha'), vaultLockKeys('beta'));
});

test('disabling a vault removes every secret it owns', () => {
  const secrets = vaultSecretKeys('alpha');
  assert.deepEqual(secrets, [
    'knoveliq.lock.alpha.enabled',
    'knoveliq.lock.alpha.credential',
    'knoveliq.lock.alpha.salt',
    'knoveliq.lock.alpha.hash',
    'knoveliq.biometric.alpha.enabled',
    'knoveliq.lock.alpha.throttle',
  ]);
  assert.equal(new Set(secrets).size, 6);
});
