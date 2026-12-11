import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contextCharBudget, fitEvidence, fitHistory } from '../src/chat/budget.ts';
import type { Evidence } from '../src/rag/citations.ts';

const evidence = (id: string, excerpt: string): Evidence => ({ id, documentId: Number(id.slice(1)), documentName: 'doc.txt', locator: 0, excerpt });

test('the prompt budget leaves room for the answer and a floor', () => {
  assert.equal(contextCharBudget(4096, 512), (4096 - 512 - 256) * 4);
  assert.equal(contextCharBudget(4096, 2048), (4096 - 2048 - 256) * 4);
  assert.equal(contextCharBudget(512, 2048), 1200);
});

test('history keeps the most recent turns within the budget', () => {
  const history = [{ content: 'a'.repeat(100) }, { content: 'b'.repeat(100) }, { content: 'c'.repeat(100) }];
  const fitted = fitHistory(history, 250);
  assert.deepEqual(fitted.map((turn) => turn.content[0]), ['b', 'c']);
});

test('evidence keeps a contiguous prefix and truncates the first when needed', () => {
  const kept = fitEvidence([evidence('S1', 'x'.repeat(700)), evidence('S2', 'y'.repeat(700))], 900);
  assert.deepEqual(kept.map((entry) => entry.id), ['S1']);

  const single = fitEvidence([evidence('S1', 'x'.repeat(700))], 200);
  assert.equal(single.length, 1);
  assert.equal(single[0]?.id, 'S1');
  assert.equal(single[0]?.excerpt.length, 177);
});
