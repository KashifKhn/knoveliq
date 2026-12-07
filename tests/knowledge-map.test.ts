import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildKnowledgeMap, ringLayout } from '../src/features/library/knowledge-map.ts';

const collections = [
  { id: 1, name: 'Research', localOnly: false },
  { id: 2, name: 'Private notes', localOnly: true },
];
const documents = [
  { id: 10, name: 'Paper', localOnly: false },
  { id: 11, name: 'Draft', localOnly: false },
  { id: 12, name: 'Loose', localOnly: false },
];
const memberships = [
  { collectionId: 1, documentId: 10 },
  { collectionId: 2, documentId: 10 },
  { collectionId: 1, documentId: 11 },
];

test('knowledge map groups documents into collections and flags shared files', () => {
  const map = buildKnowledgeMap(collections, memberships, documents);
  assert.equal(map.stats.documents, 3);
  assert.equal(map.stats.collections, 2);
  assert.equal(map.stats.links, 3);
  assert.equal(map.stats.private, 1);
  assert.deepEqual(map.shared.map((document) => document.id), [10]);
  assert.deepEqual(map.ungrouped.map((document) => document.id), [12]);
  assert.deepEqual(map.collections.find((collection) => collection.id === 1)?.documentIds, [10, 11]);
  assert.deepEqual(map.documents.find((document) => document.id === 10)?.collectionIds, [1, 2]);
});

test('knowledge map dedupes repeated memberships', () => {
  const map = buildKnowledgeMap(collections, [...memberships, { collectionId: 1, documentId: 10 }], documents);
  assert.deepEqual(map.documents.find((document) => document.id === 10)?.collectionIds, [1, 2]);
});

test('ring layout distributes points evenly on a circle', () => {
  const points = ringLayout(4, 10, { x: 0, y: 0 });
  assert.equal(points.length, 4);
  assert.ok(Math.abs(points[0]!.x) < 1e-9 && Math.abs(points[0]!.y + 10) < 1e-9);
  assert.deepEqual(ringLayout(0, 10, { x: 0, y: 0 }), []);
});
