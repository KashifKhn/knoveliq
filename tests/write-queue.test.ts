import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enqueueWrite } from '../src/database/write-queue.ts';
import { bumpVaultEpoch } from '../src/database/vault-epoch.ts';

test('serializes writes in order', async () => {
  const order: number[] = [];
  await Promise.all([
    enqueueWrite(async () => { await new Promise((resolve) => setTimeout(resolve, 10)); order.push(1); }),
    enqueueWrite(async () => { order.push(2); }),
    enqueueWrite(async () => { order.push(3); }),
  ]);
  assert.deepEqual(order, [1, 2, 3]);
});

test('a rejected write does not block the next write', async () => {
  await assert.rejects(enqueueWrite(async () => { throw new Error('failed'); }));
  assert.equal(await enqueueWrite(async () => 'ok'), 'ok');
});

test('a write queued before a vault switch is rejected', async () => {
  const pending = enqueueWrite(async () => 'old');
  bumpVaultEpoch();
  await assert.rejects(pending, /workspace changed/);
  assert.equal(await enqueueWrite(async () => 'new'), 'new');
});
