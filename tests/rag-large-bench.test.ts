import assert from 'node:assert/strict';
import { test } from 'node:test';
import { benchmarkLargeLibrary } from '../benchmarks/rag/large.ts';

test('large library benchmark returns stable timings and recommendations', () => {
  const result = benchmarkLargeLibrary({ chunks: 300, dim: 16, queries: 2, seed: 7 });
  assert.equal(result.chunks, 300);
  assert.equal(result.vectorBytes, 300 * 16 * 4);
  assert.equal(result.topChunkIds.length, 12);
  assert.ok(result.medianQueryMs >= 0);
  assert.ok(result.p95QueryMs >= result.medianQueryMs);
  assert.ok(['exact-search', 'consider-vec0', 'consider-ann'].includes(result.recommendation));
});
