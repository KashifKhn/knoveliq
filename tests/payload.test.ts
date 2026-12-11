import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRemoteRequest, type RemoteSource, type RemoteTurn } from '../src/privacy/payload.ts';

const history: RemoteTurn[] = [
  { role: 'user', content: 'first question', restricted: false },
  { role: 'assistant', content: 'answer derived from a private file', restricted: true },
];

const sources: RemoteSource[] = [
  { text: 'public.txt: public fact', restricted: false },
  { text: 'private.txt: secret', restricted: true },
];

test('builds an OpenAI-compatible payload with only permitted material', () => {
  const request = buildRemoteRequest({
    endpoint: 'https://api.example.com/v1/',
    model: 'test-model',
    system: 'You are Knoveliq.',
    history,
    question: 'second question',
    sources,
  });
  assert.ok(request.ok);
  assert.equal(request.endpoint, 'https://api.example.com/v1/chat/completions');
  const payload = JSON.parse(request.body) as { model: string; stream: boolean; messages: { role: string; content: string }[] };
  assert.equal(payload.model, 'test-model');
  assert.equal(payload.stream, true);
  const roles = payload.messages.map((message) => message.role);
  assert.deepEqual(roles, ['system', 'user', 'system', 'user']);
  assert.ok(!JSON.stringify(payload).includes('secret'));
  assert.ok(JSON.stringify(payload).includes('public fact'));
  assert.ok(!JSON.stringify(payload).includes('answer derived from a private file'));
  const sourceMessage = payload.messages.find((message) => message.content.startsWith('Sources available'));
  assert.equal(sourceMessage?.content.split('\n')[1], '[S1] public.txt: public fact');
  assert.ok(!JSON.stringify(payload).includes('[S1] [S1]'));
  assert.ok(!JSON.stringify(payload).includes('[S2]'));
  assert.equal(request.excluded, 2);
});

test('refuses to send when every source is restricted', () => {
  const request = buildRemoteRequest({
    endpoint: 'https://api.example.com/v1',
    model: 'm',
    system: 's',
    history: [],
    question: 'q',
    sources: [{ text: 'secret', restricted: true }],
  });
  assert.ok(!request.ok);
  if (!request.ok) assert.ok(request.reason.includes('private'));
});

test('sends without a source block when none are provided', () => {
  const request = buildRemoteRequest({ endpoint: 'https://x/v1', model: 'm', system: 's', history: [], question: 'q' });
  assert.ok(request.ok);
  assert.equal(JSON.parse(request.body).messages.length, 2);
});

test('forwards temperature and top_p only when provided', () => {
  const request = buildRemoteRequest({ endpoint: 'https://x/v1', model: 'm', system: 's', history: [], question: 'q', temperature: 0.4, topP: 0.8 });
  assert.ok(request.ok);
  const payload = JSON.parse(request.body) as { temperature?: number; top_p?: number };
  assert.equal(payload.temperature, 0.4);
  assert.equal(payload.top_p, 0.8);

  const plain = buildRemoteRequest({ endpoint: 'https://x/v1', model: 'm', system: 's', history: [], question: 'q' });
  assert.ok(plain.ok);
  const bare = JSON.parse(plain.body) as Record<string, unknown>;
  assert.equal('temperature' in bare, false);
  assert.equal('top_p' in bare, false);
});
