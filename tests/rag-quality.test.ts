import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateQuality, splitClaims, claimSupported, isAbstention } from '../benchmarks/rag/quality.ts';
import { evalQuestions } from '../benchmarks/rag/corpus.ts';
import type { Evidence } from '../src/rag/citations.ts';

const evidence: Evidence = {
  id: 'S1',
  documentId: 1,
  documentName: 'notes.txt',
  locator: 0,
  end: 41,
  excerpt: 'The zephyrquasar margin target is 12 percent.',
};

test('claim support accepts a grounded sentence and rejects a changed number', () => {
  assert.equal(claimSupported('The margin target is 12 percent.', [evidence]), true);
  assert.equal(claimSupported('The margin target is 99 percent.', [evidence]), false);
  assert.equal(claimSupported('The quick brown fox jumps over the lazy dog.', [evidence]), false);
});

test('claims are split without citation labels and abstention is detected', () => {
  assert.deepEqual(splitClaims('The margin target is 12 percent. [S1] The limit is 10. [S2]'), [
    'The margin target is 12 percent.',
    'The limit is 10.',
  ]);
  assert.equal(isAbstention('I could not find supporting evidence in your selected sources.'), true);
  assert.equal(isAbstention('The margin target is 12 percent.'), false);
});

test('a hallucinated answer is counted as unsupported', () => {
  const answers: Record<string, string> = {};
  for (const item of evalQuestions) {
    if (item.question === 'What is the zephyrquasar margin target?') answers[item.question] = 'The margin target is 99 percent. [S1]';
    else answers[item.question] = 'I could not find supporting evidence in your selected sources.';
  }
  const metrics = evaluateQuality({ answers });
  assert.ok(metrics.unsupportedAnswerRate > 0);
  assert.ok(metrics.entailmentRate < 1);
  assert.ok(metrics.requiredFactCoverage < 1);
});

test('citing a wrong supporting document lowers citation accuracy', () => {
  const metrics = evaluateQuality({
    docs: [
      { id: 1, name: 'alpha.txt', body: 'The alpha fact is 12 percent.' },
      { id: 2, name: 'widgets.txt', body: 'Alpha widgets are blue.' },
    ],
    questions: [{ question: 'What is the alpha fact?', documentId: 1, expected: ['12 percent'] }],
    answers: { 'What is the alpha fact?': 'The alpha fact is 12 percent. [S2]' },
  });
  assert.equal(metrics.citationRecall, 0);
  assert.equal(metrics.locatorAccuracy, 0);
  assert.ok(metrics.unsupportedAnswerRate > 0);
});
