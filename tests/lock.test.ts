import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isValidPin } from '../src/features/lock/pin.ts';
import { BLOCK_MS, EMPTY_THROTTLE, MAX_FAILURES, blockedSeconds, recordFailure } from '../src/features/lock/throttle.ts';

test('PINs must be 4 to 8 digits', () => {
  assert.equal(isValidPin('1234'), true);
  assert.equal(isValidPin('12345678'), true);
  assert.equal(isValidPin('123'), false);
  assert.equal(isValidPin('123456789'), false);
  assert.equal(isValidPin('12ab'), false);
});

test('repeated failures block entry for a cooling-off period', () => {
  let state = EMPTY_THROTTLE;
  const now = 1_000_000;
  for (let attempt = 0; attempt < MAX_FAILURES; attempt += 1) state = recordFailure(state, now);
  assert.equal(state.failures, 0);
  assert.equal(state.blockedUntil, now + BLOCK_MS);
  assert.equal(blockedSeconds(state, now), 30);
  assert.equal(blockedSeconds(state, now + BLOCK_MS), 0);
});

test('a failure below the threshold is counted and does not block', () => {
  const state = recordFailure(EMPTY_THROTTLE, 5_000);
  assert.equal(state.failures, 1);
  assert.equal(state.blockedUntil, 0);
  assert.equal(blockedSeconds(state, 5_000), 0);
});
