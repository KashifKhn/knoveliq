import assert from 'node:assert/strict';
import { test } from 'node:test';
import { approve, consumeApproval, revokeApproval } from '../src/privacy/approval.ts';

test('an approval authorizes exactly one send', () => {
  revokeApproval();
  approve({ destination: 'https://api.example.com/v1/chat/completions', digest: 'abc' });
  assert.equal(consumeApproval('https://api.example.com/v1/chat/completions', 'abc'), true);
  assert.equal(consumeApproval('https://api.example.com/v1/chat/completions', 'abc'), false);
});

test('a mismatched destination or digest is rejected and keeps the approval intact', () => {
  revokeApproval();
  approve({ destination: 'https://api.example.com/v1/chat/completions', digest: 'abc' });
  assert.equal(consumeApproval('https://other.example.com/v1/chat/completions', 'abc'), false);
  assert.equal(consumeApproval('https://api.example.com/v1/chat/completions', 'xyz'), false);
  assert.equal(consumeApproval('https://api.example.com/v1/chat/completions', 'abc'), true);
});

test('revoking removes the pending approval', () => {
  revokeApproval();
  approve({ destination: 'https://api.example.com/v1/chat/completions', digest: 'abc' });
  revokeApproval();
  assert.equal(consumeApproval('https://api.example.com/v1/chat/completions', 'abc'), false);
});
