import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beginHeavyWork, endHeavyWork, heavyWorkActive, subscribeHeavyWork } from '../src/resources/activity.ts';

test('heavy work admission tracks nested jobs and notifies subscribers', () => {
  assert.equal(heavyWorkActive(), false);
  let events = 0;
  const unsubscribe = subscribeHeavyWork(() => { events += 1; });
  beginHeavyWork();
  assert.equal(heavyWorkActive(), true);
  beginHeavyWork();
  endHeavyWork();
  assert.equal(heavyWorkActive(), true);
  endHeavyWork();
  assert.equal(heavyWorkActive(), false);
  assert.equal(events, 4);
  unsubscribe();
});

test('ending without a matching start never makes the counter negative', () => {
  endHeavyWork();
  assert.equal(heavyWorkActive(), false);
});
