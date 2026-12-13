import assert from 'node:assert/strict';
import { test } from 'node:test';
import { regeneratePlan } from '../src/chat/turns.ts';

test('regenerate reuses the last user turn and removes only the following tail', () => {
  const messages = [
    { role: 'user' as const, dbId: 1, content: 'first', state: 'complete' },
    { role: 'assistant' as const, dbId: 2, content: 'answer', state: 'complete' },
    { role: 'user' as const, dbId: 3, content: 'second', state: 'complete' },
    { role: 'assistant' as const, dbId: 4, content: 'old answer', state: 'complete' },
  ];
  const plan = regeneratePlan(messages);
  assert.equal(plan?.lastUserIndex, 2);
  assert.equal(plan?.lastUser.content, 'second');
  assert.deepEqual(plan?.prior.map((message) => message.content), ['first', 'answer']);
  assert.deepEqual(plan?.tailIds, [4]);
});

test('regenerate without a user turn is a no-op', () => {
  assert.equal(regeneratePlan([{ role: 'assistant', dbId: 1 }]), null);
});

test('regenerate tolerates unpersisted tail messages', () => {
  const plan = regeneratePlan([
    { role: 'user', dbId: 1 },
    { role: 'assistant' },
    { role: 'assistant', dbId: 9 },
  ]);
  assert.deepEqual(plan?.tailIds, [9]);
});
