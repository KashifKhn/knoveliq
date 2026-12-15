import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isLegacyHash, isScryptHash, SCRYPT_PREFIX } from '../src/features/lock/hash-format.ts';

test('detects the new scrypt hash format', () => {
  assert.equal(isScryptHash(`${SCRYPT_PREFIX}${'a'.repeat(64)}`), true);
  assert.equal(isScryptHash(`${SCRYPT_PREFIX}${'a'.repeat(63)}`), false);
  assert.equal(isScryptHash(`${SCRYPT_PREFIX}${'G'.repeat(64)}`), false);
  assert.equal(isLegacyHash(`${SCRYPT_PREFIX}${'a'.repeat(64)}`), false);
});

test('detects the legacy SHA-256 hash for transparent upgrade', () => {
  assert.equal(isLegacyHash('a'.repeat(64)), true);
  assert.equal(isLegacyHash('a'.repeat(63)), false);
  assert.equal(isLegacyHash('G'.repeat(64)), false);
  assert.equal(isScryptHash('a'.repeat(64)), false);
});
