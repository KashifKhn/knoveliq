import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatCredential, parseCredential } from '../src/features/lock/credential.ts';

const salt = 'a'.repeat(32);
const hash = `scrypt$${'b'.repeat(64)}`;

test('lock credential round-trips salt and hash together', () => {
  const serialized = formatCredential({ salt, hash });
  assert.deepEqual(parseCredential(serialized), { salt, hash });
});

test('malformed lock credentials are rejected', () => {
  assert.equal(parseCredential(null), null);
  assert.equal(parseCredential(''), null);
  assert.equal(parseCredential(`v1:${salt}`), null);
  assert.equal(parseCredential(`v1:${'z'.repeat(32)}:${hash}`), null);
  assert.equal(parseCredential(`v2:${salt}:${hash}`), null);
  assert.equal(parseCredential(`v1:${salt}:not-a-hash`), null);
});
