import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeTranscript } from '../src/features/voice/text.ts';

test('transcripts collapse whitespace for review and chat', () => {
  assert.equal(normalizeTranscript('  hello\n\n  world  '), 'hello world');
  assert.equal(normalizeTranscript('one\ttwo\r\nthree'), 'one two three');
  assert.equal(normalizeTranscript('   '), '');
});
