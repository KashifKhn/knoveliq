import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cosine, fuse, normalize, pickEmbeddingModel, scopeClause, type KeywordHit, type VectorHit } from '../src/rag/retrieval.ts';

test('fuse combines keyword and vector hits with reciprocal rank fusion', () => {
  const keyword: KeywordHit[] = [
    { chunkId: 1, documentId: 10 },
    { chunkId: 2, documentId: 10 },
  ];
  const vector: VectorHit[] = [
    { chunkId: 2, documentId: 10, similarity: 0.8 },
    { chunkId: 3, documentId: 11, similarity: 0.6 },
  ];
  const fused = fuse(keyword, vector, 3);
  assert.equal(fused[0]?.chunkId, 2);
  const expected = 1 / (60 + 1) + 1 / (60 + 2);
  assert.ok(Math.abs(fused[0]!.score - expected) < 1e-9);
  assert.equal(fused.length, 3);
});

test('fuse respects the limit and sorts by score', () => {
  const keyword: KeywordHit[] = [1, 2, 3, 4].map((chunkId) => ({ chunkId, documentId: 1 }));
  const vector: VectorHit[] = [5, 6].map((chunkId) => ({ chunkId, documentId: 2, similarity: 0.5 }));
  const fused = fuse(keyword, vector, 4);
  assert.equal(fused.length, 4);
  for (let index = 1; index < fused.length; index++) {
    assert.ok(fused[index - 1]!.score >= fused[index]!.score);
  }
});

test('cosine similarity handles identical, orthogonal and empty vectors', () => {
  const a = new Float32Array([1, 0, 1]);
  const b = new Float32Array([1, 0, 1]);
  const c = new Float32Array([0, 1, 0]);
  assert.ok(Math.abs(cosine(a, b) - 1) < 1e-9);
  assert.equal(cosine(a, c), 0);
  assert.equal(cosine(new Float32Array(0), new Float32Array(0)), 0);
});

test('normalize produces unit-length vectors and survives zero vectors', () => {
  const normalized = normalize(new Float32Array([3, 4]));
  assert.ok(Math.abs(normalized[0]! - 0.6) < 1e-6);
  assert.ok(Math.abs(normalized[1]! - 0.8) < 1e-6);
  const zero = normalize(new Float32Array([0, 0]));
  assert.equal(zero[0], 0);
});

test('scopeClause builds IN clauses with placeholders', () => {
  assert.equal(scopeClause([1, 2, 3]), 'c.document_id IN (?, ?, ?)');
  assert.equal(scopeClause([]), '0');
});

test('the newest installed embedding model is chosen deterministically', () => {
  const installed = [
    { id: 'bge', purpose: 'embedding', installedAt: 100 },
    { id: 'generation', purpose: 'generation', installedAt: 500 },
    { id: 'e5', purpose: 'embedding', installedAt: 200 },
  ];
  assert.equal(pickEmbeddingModel(installed)?.id, 'e5');
  assert.equal(pickEmbeddingModel([{ id: 'generation', purpose: 'generation', installedAt: 1 }]), undefined);
});
