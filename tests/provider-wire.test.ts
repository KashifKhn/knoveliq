import assert from 'node:assert/strict';
import { test } from 'node:test';
import { extractStreamEvent, providerHeaders, providerTestBody } from '../src/providers/wire.ts';

test('provider headers match the selected API format', () => {
  assert.deepEqual(providerHeaders('openai', 'sk-test'), { Authorization: 'Bearer sk-test' });
  assert.deepEqual(providerHeaders('anthropic', 'sk-ant'), {
    'x-api-key': 'sk-ant',
    'anthropic-version': '2023-06-01',
  });
});

test('connection tests use the format-specific body', () => {
  const openai = JSON.parse(providerTestBody('openai', 'gpt-test')) as Record<string, unknown>;
  assert.equal(openai.stream, false);
  assert.equal(openai.max_tokens, 1);
  const anthropic = JSON.parse(providerTestBody('anthropic', 'claude-test')) as Record<string, unknown>;
  assert.equal(anthropic.stream, undefined);
  assert.equal(anthropic.max_tokens, 1);
});

test('OpenAI SSE deltas are extracted', () => {
  assert.deepEqual(extractStreamEvent('openai', { choices: [{ delta: { content: 'Hello' } }] }), { text: 'Hello' });
  assert.deepEqual(extractStreamEvent('openai', { choices: [] }), {});
  assert.deepEqual(extractStreamEvent('openai', { choices: [{ delta: { content: null } }] }), {});
});

test('Anthropic SSE events are extracted', () => {
  assert.deepEqual(extractStreamEvent('anthropic', {
    type: 'content_block_delta',
    delta: { type: 'text_delta', text: 'Hello' },
  }), { text: 'Hello' });
  assert.deepEqual(extractStreamEvent('anthropic', { type: 'message_stop' }), { done: true });
  assert.deepEqual(extractStreamEvent('anthropic', { type: 'ping' }), {});
  assert.deepEqual(extractStreamEvent('anthropic', {
    type: 'error',
    error: { type: 'overloaded_error', message: 'Overloaded' },
  }), { error: 'Overloaded' });
});
