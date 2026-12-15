import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeLoadedMessages } from '../src/chat/load-guard.ts';

const row = (key: string, dbId?: number) => ({ key, dbId });

test('uses the loaded page when the session has no local messages', () => {
  assert.deepEqual(mergeLoadedMessages([row('m1', 1), row('m2', 2)], []).map((message) => message.key), ['m1', 'm2']);
});

test('keeps history and appends optimistic messages that arrived during the load', () => {
  const merged = mergeLoadedMessages([row('m1', 1), row('m2', 2)], [row('u9'), row('a9')]);
  assert.deepEqual(merged.map((message) => message.key), ['m1', 'm2', 'u9', 'a9']);
});

test('does not duplicate a persisted message that is also present locally', () => {
  const merged = mergeLoadedMessages([row('m1', 1), row('m2', 2)], [row('m2', 2)]);
  assert.deepEqual(merged.map((message) => message.key), ['m1', 'm2']);
});

test('a stale page cannot replace the local thread', () => {
  const merged = mergeLoadedMessages([row('m1', 1)], [row('m1', 1), row('m3', 3)]);
  assert.deepEqual(merged.map((message) => message.key), ['m1', 'm3']);
});
