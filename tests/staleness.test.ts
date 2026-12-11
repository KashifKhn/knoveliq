import assert from 'node:assert/strict';
import { test } from 'node:test';
import { analyzeCitations } from '../src/rag/staleness.ts';
import type { Evidence } from '../src/rag/citations.ts';

const evidence = (id: string, documentId: number, revision?: number, documentName = `Doc ${documentId}`): Evidence => ({
  id,
  documentId,
  documentName,
  locator: 0,
  excerpt: 'text',
  revision,
});

test('citations are healthy when revisions match the current document', () => {
  const health = analyzeCitations([evidence('S1', 1, 2), evidence('S2', 2, 1)], new Map([[1, 2], [2, 1]]));
  assert.equal(health.stale, false);
  assert.equal(health.conflicting, false);
  assert.deepEqual(health.staleNames, []);
});

test('citations are stale when the source was re-imported after the answer', () => {
  const health = analyzeCitations([evidence('S1', 1, 1, 'Notes'), evidence('S2', 2, 4, 'Report')], new Map([[1, 3], [2, 4]]));
  assert.equal(health.stale, true);
  assert.deepEqual(health.staleNames, ['Notes']);
  assert.equal(health.conflicting, false);
});

test('citation health flags multiple revisions of the same document as conflicting', () => {
  const health = analyzeCitations([evidence('S1', 1, 1), evidence('S2', 1, 2)], new Map([[1, 2]]));
  assert.equal(health.conflicting, true);
  assert.equal(health.stale, true);
  assert.deepEqual(health.conflictNames, ['Doc 1']);
});

test('citations without revision metadata are not flagged', () => {
  const health = analyzeCitations([evidence('S1', 1), evidence('S2', 2)], new Map([[1, 5], [2, 9]]));
  assert.deepEqual(health, { stale: false, staleNames: [], conflicting: false, conflictNames: [] });
});

test('a source deleted after the answer is reported as stale', () => {
  const health = analyzeCitations([evidence('S1', 1, 2, 'Removed notes'), evidence('S2', 2, 1)], new Map([[2, 1]]));
  assert.equal(health.stale, true);
  assert.deepEqual(health.staleNames, ['Removed notes']);
});
