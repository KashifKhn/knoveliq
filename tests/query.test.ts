import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveQuery } from '../src/chat/query.ts';

const history = [
  { role: 'user' as const, content: 'What was revenue in 2024?' },
  { role: 'assistant' as const, content: 'Revenue was 12 million.' },
];

test('a short follow-up inherits the previous user question', () => {
  assert.equal(resolveQuery('How about the previous year?', history), 'What was revenue in 2024? How about the previous year?');
});

test('a standalone question is left unchanged', () => {
  assert.equal(resolveQuery('Summarize the contract renewal terms.', history), 'Summarize the contract renewal terms.');
});

test('long questions are not rewritten even when they contain pronouns', () => {
  const question = 'Can you explain why this clause is different from the other agreement in the portfolio and what it means for renewal?';
  assert.equal(resolveQuery(question, history), question);
});

test('no prior user turn leaves the question intact', () => {
  assert.equal(resolveQuery('What about it?', []), 'What about it?');
});
