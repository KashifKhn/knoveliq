import assert from 'node:assert/strict';
import { test } from 'node:test';
import { answerRestriction, applyCitations, type Evidence } from '../src/rag/citations.ts';

const evidence: Evidence[] = [
  { id: 'S1', documentId: 1, documentName: 'alpha.txt', locator: 0, excerpt: 'first' },
  { id: 'S2', documentId: 2, documentName: 'beta.txt', locator: 400, excerpt: 'second' },
];

test('keeps valid citations and records used evidence', () => {
  const result = applyCitations('The margin is 12% [S1]. See also [S2].', evidence, new Set());
  assert.equal(result.content, 'The margin is 12% [S1]. See also [S2].');
  assert.deepEqual(result.used.map((entry) => entry.id), ['S1', 'S2']);
  assert.equal(result.unverified, false);
  assert.equal(result.restricted, false);
});

test('removes unknown citation labels and flags the answer', () => {
  const result = applyCitations('Claim one [S9] and claim two [S1].', evidence, new Set());
  assert.equal(result.content, 'Claim one  and claim two [S1].');
  assert.deepEqual(result.used.map((entry) => entry.id), ['S1']);
  assert.equal(result.unverified, true);
});

test('marks restricted answers when private sources are cited', () => {
  const result = applyCitations('Private fact [S2] with public context [S1].', evidence, new Set([2]));
  assert.equal(result.restricted, true);
  const clean = applyCitations('Only public fact [S1].', evidence, new Set([2]));
  assert.equal(clean.restricted, false);
});

test('empty answer text stays empty', () => {
  const result = applyCitations('', evidence, new Set());
  assert.equal(result.content, '');
  assert.equal(result.used.length, 0);
});

test('inherits restriction from every provided private source, even when the model omits it', () => {
  const publicOnly = applyCitations('Only public fact [S1].', evidence, new Set([2]));
  assert.equal(answerRestriction(evidence, new Set([2]), publicOnly), true);
  assert.equal(answerRestriction(evidence, new Set(), publicOnly), false);
});

test('inherits restriction from private memory or persona supplied to the model', () => {
  const publicOnly = applyCitations('Only public fact [S1].', evidence, new Set());
  assert.equal(answerRestriction(evidence, new Set(), publicOnly, true), true);
  assert.equal(answerRestriction(evidence, new Set(), publicOnly, false), false);
});
