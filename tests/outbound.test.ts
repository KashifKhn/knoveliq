import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordOutboundEvent, setOutboundRecorder, type OutboundRecord } from '../src/privacy/outbound.ts';

test('records outbound events through the configured recorder', () => {
  const seen: OutboundRecord[] = [];
  setOutboundRecorder((record) => seen.push(record));
  recordOutboundEvent({ destination: 'https://api.example.com/v1/chat/completions', outcome: 'sent', model: 'm' });
  setOutboundRecorder(undefined);
  assert.equal(seen.length, 1);
  assert.equal(seen[0]?.destination, 'https://api.example.com/v1/chat/completions');
  assert.equal(seen[0]?.outcome, 'sent');
});

test('a throwing recorder is disabled instead of breaking the caller', () => {
  let calls = 0;
  setOutboundRecorder(() => {
    calls += 1;
    throw new Error('recorder failed');
  });
  recordOutboundEvent({ destination: 'a', outcome: 'sent' });
  recordOutboundEvent({ destination: 'b', outcome: 'sent' });
  setOutboundRecorder(undefined);
  assert.equal(calls, 1);
});
