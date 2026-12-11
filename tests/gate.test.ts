import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acquireGate, GateError, releaseGate } from '../src/resources/gate.ts';

test('the gate hands ownership to queued jobs in order', async () => {
  await acquireGate('a');
  const order: string[] = [];
  const b = acquireGate('b').then(() => order.push('b'));
  const c = acquireGate('c').then(() => order.push('c'));
  releaseGate('a');
  await b;
  releaseGate('b');
  await c;
  releaseGate('c');
  assert.deepEqual(order, ['b', 'c']);
});

test('an already-aborted signal is rejected before it acquires the gate', async () => {
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(acquireGate('x', controller.signal), GateError);
  await acquireGate('y');
  releaseGate('y');
});

test('an aborting waiter is removed instead of taking the gate', async () => {
  await acquireGate('holder');
  const controller = new AbortController();
  const waiting = acquireGate('waiter', controller.signal);
  controller.abort();
  await assert.rejects(waiting, GateError);
  releaseGate('holder');
  await acquireGate('next');
  releaseGate('next');
});

test('re-acquiring while already holding is rejected instead of deadlocking', async () => {
  await acquireGate('same');
  await assert.rejects(acquireGate('same'), GateError);
  releaseGate('same');
});
