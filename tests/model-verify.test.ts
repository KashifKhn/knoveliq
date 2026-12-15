import assert from 'node:assert/strict';
import { test } from 'node:test';
import { artifactMatches, metadataMatches } from '../src/models/verify.ts';

test('a model file must exist with the exact catalog size', () => {
  assert.equal(artifactMatches({ exists: true, size: 100 }, 100), true);
  assert.equal(artifactMatches({ exists: true, size: 99 }, 100), false);
  assert.equal(artifactMatches({ exists: false, size: 100 }, 100), false);
  assert.equal(artifactMatches({ exists: true }, 100), false);
});

test('stored metadata must match the trusted checksum and size', () => {
  const expected = { sha256: 'abc', size: 100 };
  assert.equal(metadataMatches({ sha256: 'abc', size: 100 }, expected), true);
  assert.equal(metadataMatches({ sha256: 'def', size: 100 }, expected), false);
  assert.equal(metadataMatches({ sha256: 'abc', size: 99 }, expected), false);
  assert.equal(metadataMatches(undefined, expected), false);
});
