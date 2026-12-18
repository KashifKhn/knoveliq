import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hydrateTurnIds, regeneratePlan, undoPlan } from '../src/chat/turns.ts';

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

test('undo removes the last user turn and its answers', () => {
  const messages = [
    { role: 'user' as const, dbId: 1, content: 'first', state: 'complete' },
    { role: 'assistant' as const, dbId: 2, content: 'answer', state: 'complete' },
    { role: 'user' as const, dbId: 3, content: 'second', state: 'stopped' },
    { role: 'assistant' as const, dbId: 4, content: 'partial', state: 'stopped' },
  ];
  const plan = undoPlan(messages);
  assert.equal(plan?.lastUserIndex, 2);
  assert.equal(plan?.text, 'second');
  assert.deepEqual(plan?.removed.map((message) => message.content), ['second', 'partial']);
});

test('undo with no user turn is a no-op', () => {
  assert.equal(undoPlan([{ role: 'assistant', content: 'answer' }]), null);
});

test('regenerate tolerates unpersisted tail messages', () => {
  const plan = regeneratePlan([
    { role: 'user', dbId: 1 },
    { role: 'assistant' },
    { role: 'assistant', dbId: 9 },
  ]);
  assert.deepEqual(plan?.tailIds, [9]);
});

test('hydrates ids for messages whose insert completed after the render', () => {
  const messages = [
    { role: 'user' as const, key: 'u1' },
    { role: 'assistant' as const, key: 'a1' },
    { role: 'assistant' as const, key: 'a2', dbId: 4 },
  ];
  const hydrated = hydrateTurnIds(messages, new Map([['u1', 3], ['a1', 4], ['a2', 9]]));
  assert.equal(hydrated[0]?.dbId, 3);
  assert.equal(hydrated[1]?.dbId, 4);
  assert.equal(hydrated[2]?.dbId, 4);
});
