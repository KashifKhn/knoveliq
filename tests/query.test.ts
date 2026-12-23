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

test('a standalone short wh-question is not rewritten with prior context', () => {
  assert.equal(resolveQuery('When does Project Aurora launch?', history), 'When does Project Aurora launch?');
  assert.equal(resolveQuery('What is the approved budget?', history), 'What is the approved budget?');
  assert.equal(resolveQuery('Who is the chief executive?', history), 'Who is the chief executive?');
});

test('a short wh-fragment still uses prior context', () => {
  assert.equal(resolveQuery('Why?', history), 'What was revenue in 2024? Why?');
});

test('prior context is truncated without cutting off the current question', () => {
  const longHistory = [{ role: 'user' as const, content: 'background '.repeat(80) }];
  const resolved = resolveQuery('How about it?', longHistory);
  assert.ok(resolved.endsWith('How about it?'));
  assert.ok(resolved.length <= 240);
  assert.ok(resolved.includes('background'));
});
