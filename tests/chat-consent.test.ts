import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chatConsentKey, clearChatConsents, grantChatConsent, hasChatConsent, revokeChatConsent } from '../src/privacy/chat-consent.ts';

const consent = {
  endpoint: 'http://10.0.2.2:8379/v1/chat/completions',
  signature: 'provider-signature',
  mode: 'home' as const,
};

test('a chat grant is keyed by vault and chat, not chat id alone', () => {
  clearChatConsents();
  const key = chatConsentKey('vault-a', 7);
  assert.equal(key, 'vault-a:7');
  assert.equal(chatConsentKey('', 7), null);
  assert.equal(chatConsentKey('vault-a', 0), null);
  if (!key) return;
  grantChatConsent(key, consent);
  assert.equal(hasChatConsent(key, consent), true);
  assert.equal(hasChatConsent(chatConsentKey('vault-b', 7)!, consent), false);
});

test('a changed endpoint, provider signature or mode invalidates the grant', () => {
  clearChatConsents();
  const key = chatConsentKey('vault-a', 7)!;
  grantChatConsent(key, consent);
  assert.equal(hasChatConsent(key, { ...consent, endpoint: 'https://api.example.com/v1/chat/completions' }), false);
  assert.equal(hasChatConsent(key, consent), false);
  grantChatConsent(key, consent);
  assert.equal(hasChatConsent(key, { ...consent, signature: 'other' }), false);
  grantChatConsent(key, consent);
  assert.equal(hasChatConsent(key, { ...consent, mode: 'cloud' }), false);
});

test('revoking one chat leave other grants intact', () => {
  clearChatConsents();
  const first = chatConsentKey('vault-a', 1)!;
  const second = chatConsentKey('vault-a', 2)!;
  grantChatConsent(first, consent);
  grantChatConsent(second, consent);
  revokeChatConsent(first);
  assert.equal(hasChatConsent(first, consent), false);
  assert.equal(hasChatConsent(second, consent), true);
  clearChatConsents();
  assert.equal(hasChatConsent(second, consent), false);
});
