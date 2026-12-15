import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideKey } from '../src/database/key-policy.ts';

const key = 'a'.repeat(64);

test('a missing key is created only when no database exists', () => {
  assert.equal(decideKey(null, false), 'create');
  assert.equal(decideKey(null, true), 'missing');
});

test('a stored key is used only when it is a 32-byte hex string', () => {
  assert.equal(decideKey(key, true), 'use');
  assert.equal(decideKey(key, false), 'use');
  assert.equal(decideKey('short', true), 'invalid');
  assert.equal(decideKey('G'.repeat(64), true), 'invalid');
});
