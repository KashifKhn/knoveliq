import assert from 'node:assert/strict';
import { test } from 'node:test';
import { artifactMatches, metadataMatches, pauseStateMatches } from '../src/models/verify.ts';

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

test('a resumed download must match its URL, partial path and recorded bytes', () => {
  const state = { url: 'https://example.com/model.gguf', fileUri: 'file:///models/model.gguf.part' };
  assert.equal(pauseStateMatches(state, { url: state.url, fileUri: state.fileUri, partialSize: 100, received: 100 }), true);
  assert.equal(pauseStateMatches(state, { url: state.url, fileUri: state.fileUri, partialSize: 120, received: 100 }), false);
  assert.equal(pauseStateMatches(state, { url: 'https://example.com/other.gguf', fileUri: state.fileUri }), false);
  assert.equal(pauseStateMatches(state, { url: state.url, fileUri: 'file:///models/other.part' }), false);
});
