import assert from 'node:assert/strict';
import { test } from 'node:test';
import { historyHasRestricted, selectHistory } from '../src/chat/history.ts';

const turns = [
  { role: 'user' as const, content: 'first', state: 'complete', restricted: false },
  { role: 'assistant' as const, content: 'answer from private file', state: 'complete', restricted: true },
  { role: 'assistant' as const, content: '', state: 'complete', restricted: false },
  { role: 'assistant' as const, content: 'failed answer', state: 'failed', restricted: false },
  { role: 'user' as const, content: 'second', state: 'complete', restricted: false },
];

test('selectHistory preserves the restricted flag of prior answers', () => {
  const history = selectHistory(turns, 8);
  assert.deepEqual(history.map((turn) => turn.content), ['first', 'answer from private file', 'second']);
  assert.equal(history[1]?.restricted, true);
});

test('selectHistory drops failed and empty turns and honours the limit', () => {
  const history = selectHistory(turns, 2);
  assert.deepEqual(history.map((turn) => turn.content), ['answer from private file', 'second']);
});

test('historyHasRestricted detects any restricted prior turn', () => {
  const history = selectHistory(turns, 8);
  assert.equal(historyHasRestricted(history), true);
  assert.equal(historyHasRestricted(history.filter((turn) => !turn.restricted)), false);
});
