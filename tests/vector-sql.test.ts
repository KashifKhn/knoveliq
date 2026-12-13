import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_COSINE_DISTANCE, MIN_SIMILARITY, nativeVectorSearchQuery, scopeBatches, similarityFromDistance, SCOPE_BATCH } from '../src/rag/vector.ts';

test('cosine distance maps to the existing similarity threshold', () => {
  assert.ok(Math.abs(MAX_COSINE_DISTANCE - (1 - MIN_SIMILARITY)) < 1e-12);
  assert.ok(Math.abs(similarityFromDistance(0) - 1) < 1e-12);
  assert.ok(Math.abs(similarityFromDistance(MAX_COSINE_DISTANCE) - MIN_SIMILARITY) < 1e-9);
});

test('native vector query orders by distance with a stable tie-break', () => {
  const sql = nativeVectorSearchQuery([]);
  assert.match(sql, /vec_distance_cosine\(e\.vector, \?\)/);
  assert.match(sql, /ORDER BY distance ASC, chunkId ASC/);
  assert.match(sql, /LIMIT \?/);
  assert.doesNotMatch(sql, /IN \(/);
  assert.equal((sql.match(/\?/g) ?? []).length, 5);
});

test('native vector query keeps scope filters before distance thresholding', () => {
  const sql = nativeVectorSearchQuery([4, 7]);
  assert.match(sql, /c\.document_id IN \(\?, \?\)/);
  assert.ok(sql.indexOf('c.document_id IN') < sql.indexOf('distance <= ?'));
  assert.equal((sql.match(/\?/g) ?? []).length, 7);
});

test('large scopes split into bounded binding batches without losing order', () => {
  const ids = Array.from({ length: SCOPE_BATCH * 2 + 3 }, (_, index) => index + 1);
  const batches = scopeBatches(ids);
  assert.deepEqual(batches.map((batch) => batch.length), [SCOPE_BATCH, SCOPE_BATCH, 3]);
  assert.deepEqual(batches.flat(), ids);
  assert.deepEqual(scopeBatches([]), []);
});

