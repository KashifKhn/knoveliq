import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isAllowedEndpoint } from '../src/privacy/endpoint.ts';

test('remote providers require HTTPS', () => {
  assert.equal(isAllowedEndpoint('https://api.example.com/v1/chat/completions'), true);
  assert.equal(isAllowedEndpoint('http://api.example.com/v1/chat/completions'), false);
});

test('Home-network HTTP is limited to local development hosts', () => {
  assert.equal(isAllowedEndpoint('http://localhost:8080/v1/chat/completions', 'home'), true);
  assert.equal(isAllowedEndpoint('http://127.0.0.1:8080/v1/chat/completions', 'home'), true);
  assert.equal(isAllowedEndpoint('http://10.0.2.2:8080/v1/chat/completions', 'home'), true);
  assert.equal(isAllowedEndpoint('http://study.local:8080/v1/chat/completions', 'home'), true);
  assert.equal(isAllowedEndpoint('http://192.168.1.20:11434/v1/chat/completions', 'home'), false);
  assert.equal(isAllowedEndpoint('https://192.168.1.20:11434/v1/chat/completions', 'home'), true);
  assert.equal(isAllowedEndpoint('http://study.local:8080/v1/chat/completions', 'cloud'), false);
});

test('credentials, unsupported schemes and public HTTP are rejected', () => {
  assert.equal(isAllowedEndpoint('https://user:pass@api.example.com/v1'), false);
  assert.equal(isAllowedEndpoint('file:///tmp/model'), false);
  assert.equal(isAllowedEndpoint('ftp://example.com/file'), false);
  assert.equal(isAllowedEndpoint('not a url'), false);
});
