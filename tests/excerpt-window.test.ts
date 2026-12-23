import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chunkText } from '../src/rag/chunker.ts';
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

test('a later chunk excerpt starts at the matched text, not the chunk locator', () => {
  const sentences = Array.from({ length: 50 }, (_, index) => `Sentence ${index} contains filler words about ordinary topics.`);
  const body = `${sentences.join(' ')} The final zirconium clause is on the last line.`;
  const chunks = chunkText(body);
  const target = chunks[chunks.length - 1]!;
  const excerpt = chunkExcerpt(body, 'zirconium clause', target.locator, target.text, 400);
  const needle = excerptBody(excerpt.text);
  assert.equal(body.slice(excerpt.start, excerpt.start + needle.length), needle);
  assert.ok(excerpt.start > target.locator);
});
