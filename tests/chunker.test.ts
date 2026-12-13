import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chunkText, CHUNK_TARGET, CHUNK_OVERLAP, CHUNKER_VERSION } from '../src/rag/chunker.ts';

test('chunks short text into a single chunk with a valid locator', () => {
  const text = 'First paragraph here.\n\nSecond paragraph follows.';
  const chunks = chunkText(text);
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0]?.seq, 0);
  assert.equal(text.slice(chunks[0]?.locator ?? -1, (chunks[0]?.locator ?? 0) + 5), 'First');
});

test('chunks long text near the target size with overlap and unique seqs', () => {
  const paragraph = 'The quick brown fox jumps over the lazy dog. '.repeat(40);
  const text = `${paragraph}\n\n${paragraph}\n\n${paragraph}`;
  const chunks = chunkText(text);
  assert.ok(chunks.length > 1);
  const seqs = chunks.map((chunk) => chunk.seq);
  assert.deepEqual(seqs, chunks.map((_, index) => index));
  for (const chunk of chunks.slice(1)) {
    assert.ok(chunk.text.length <= CHUNK_TARGET + CHUNK_OVERLAP + 200);
    assert.equal(chunk.text, chunk.text.trim());
  }
  const overlapTail = chunks[0]!.text.slice(-40);
  assert.ok(chunks[1]!.text.includes(overlapTail.trim().split(' ').slice(-1)[0]!));
});

test('skips empty paragraphs and preserves word boundaries', () => {
  const text = 'Alpha beta.\n\n\n\nGamma delta.\n\n   \n\nEpsilon.';
  const chunks = chunkText(text);
  assert.equal(chunks.length, 1);
  assert.ok(chunks[0]!.text.includes('Alpha beta.'));
  assert.ok(chunks[0]!.text.includes('Epsilon.'));
});

test('chunker version is stable', () => {
  assert.equal(CHUNKER_VERSION, 'paragraph-v2');
});

test('markdown headings start a new structural segment', () => {
  const intro = 'intro '.repeat(160);
  const text = `${intro}\n\n## Renewal terms\n${'The clause continues. '.repeat(60)}`;
  const chunks = chunkText(text);
  const heading = text.indexOf('## Renewal terms');
  assert.ok(chunks.some((chunk) => chunk.locator === heading && chunk.text.includes('## Renewal terms')));
});
