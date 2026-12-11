import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveGenerationScope } from '../src/chat/scope.ts';

test('general chat never searches even without a scope', () => {
  assert.deepEqual(resolveGenerationScope('general', []), { search: false, abstain: false });
});

test('documents chat with no sources abstains instead of searching the whole library', () => {
  assert.deepEqual(resolveGenerationScope('documents', []), { search: false, abstain: true });
});

test('mixed chat with no sources skips retrieval and answers from general knowledge', () => {
  assert.deepEqual(resolveGenerationScope('mixed', []), { search: false, abstain: false });
});

test('a selected document scope enables retrieval', () => {
  assert.deepEqual(resolveGenerationScope('documents', [3]), { search: true, abstain: false });
  assert.deepEqual(resolveGenerationScope('mixed', [3, 7]), { search: true, abstain: false });
});
