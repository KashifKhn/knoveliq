import assert from 'node:assert/strict';
import { test } from 'node:test';
import { approve, consumeApproval, revokeApproval } from '../src/privacy/approval.ts';
import { isAllowedEndpoint } from '../src/privacy/endpoint.ts';
import { providerSignature } from '../src/privacy/provider.ts';

const destination = 'https://api.example.com/v1/chat/completions';
const cloud = { mode: 'cloud' as const };

test('an approval authorizes exactly one send', () => {
  revokeApproval();
  approve({ destination, digest: 'abc', mode: 'cloud' });
  assert.equal(consumeApproval(destination, 'abc', cloud), true);
  assert.equal(consumeApproval(destination, 'abc', cloud), false);
});

test('a mismatched destination or digest is rejected and keeps the approval intact', () => {
  revokeApproval();
  approve({ destination, digest: 'abc', mode: 'cloud' });
  assert.equal(consumeApproval('https://other.example.com/v1/chat/completions', 'abc', cloud), false);
  assert.equal(consumeApproval(destination, 'xyz', cloud), false);
  assert.equal(consumeApproval(destination, 'abc', cloud), true);
});

test('revoking removes the pending approval', () => {
  revokeApproval();
  approve({ destination, digest: 'abc', mode: 'cloud' });
  revokeApproval();
  assert.equal(consumeApproval(destination, 'abc', cloud), false);
});

test('an expired approval is rejected and cleared', () => {
  revokeApproval();
  approve({ destination, digest: 'abc', mode: 'cloud', expiresAt: Date.now() - 1 });
  assert.equal(consumeApproval(destination, 'abc', cloud), false);
  assert.equal(consumeApproval(destination, 'abc', cloud), false);
});

test('a future expiry still authorizes one send', () => {
  revokeApproval();
  approve({ destination, digest: 'abc', mode: 'cloud', expiresAt: Date.now() + 60000 });
  assert.equal(consumeApproval(destination, 'abc', cloud), true);
  assert.equal(consumeApproval(destination, 'abc', cloud), false);
});

test('mode, provider kind and provider revision are part of the authorization', () => {
  const signature = providerSignature({
    kind: 'cloud', format: 'openai', label: 'Cloud', baseUrl: 'https://api.example.com/v1', model: 'model', apiKeyRef: 'key',
  });
  const rotatedKey = providerSignature({
    kind: 'cloud', format: 'openai', label: 'Cloud', baseUrl: 'https://api.example.com/v1', model: 'model', apiKeyRef: 'key', apiKey: 'new-secret',
  });
  assert.notEqual(signature, rotatedKey);
  const anthropic = providerSignature({
    kind: 'cloud', format: 'anthropic', label: 'Cloud', baseUrl: 'https://api.example.com/v1', model: 'model', apiKeyRef: 'key',
  });
  assert.notEqual(signature, anthropic);
  revokeApproval();
  approve({ destination, digest: 'abc', mode: 'cloud', providerKind: 'cloud', configSignature: signature });
  assert.equal(consumeApproval(destination, 'abc', { mode: 'home', providerKind: 'cloud', configSignature: signature }), false);
  assert.equal(consumeApproval(destination, 'abc', { mode: 'cloud', providerKind: 'home', configSignature: signature }), false);
  assert.equal(consumeApproval(destination, 'abc', { mode: 'cloud', providerKind: 'cloud', configSignature: 'changed' }), false);
  assert.equal(consumeApproval(destination, 'abc', { mode: 'cloud', providerKind: 'cloud', configSignature: anthropic }), false);
  assert.equal(consumeApproval(destination, 'abc', { mode: 'cloud', providerKind: 'cloud', configSignature: signature }), true);
});

test('Home mode permits localhost HTTP while cloud mode does not', () => {
  assert.equal(isAllowedEndpoint('http://localhost:11434/v1/chat/completions', 'home'), true);
  assert.equal(isAllowedEndpoint('http://localhost:11434/v1/chat/completions', 'cloud'), false);
  assert.equal(isAllowedEndpoint('https://api.example.com/v1/chat/completions', 'cloud'), true);
  assert.equal(isAllowedEndpoint('https://api.example.com/v1/chat/completions', 'sealed'), false);
});
