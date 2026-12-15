import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chunkExcerpt, excerptBody } from '../src/rag/excerpt.ts';

test('an excerpt is taken from the document body, not the chunk overlap prefix', () => {
  const body = 'The zephyrquasar margin target is 12 percent. The next clause follows.';
  const locator = body.indexOf('The next clause');
  const chunkText = `${body.slice(body.indexOf('margin target'), locator)}\nThe next clause follows.`;
  const excerpt = chunkExcerpt(body, 'next clause', locator, chunkText, 80);
  const needle = excerptBody(excerpt.text);
  assert.equal(body.slice(excerpt.start, excerpt.start + needle.length), needle);
  assert.equal(excerpt.text.includes('margin target margin target'), false);
});

test('without a body the excerpt falls back to the chunk with its locator', () => {
  const excerpt = chunkExcerpt('', 'target', 40, 'the target clause', 80);
  assert.equal(excerpt.text, 'the target clause');
  assert.equal(excerpt.start, 40);
  assert.equal(excerpt.end, 57);
});
