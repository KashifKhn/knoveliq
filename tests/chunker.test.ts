import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chunkText, CHUNK_TARGET, CHUNK_OVERLAP, CHUNKER_VERSION } from '../src/rag/chunker.ts';

function assertAligned(source: string, chunks: ReturnType<typeof chunkText>) {
  for (const chunk of chunks) {
    assert.equal(source.slice(chunk.locator, chunk.locator + chunk.text.length), chunk.text);
  }
}

test('chunks short text into a single chunk with a valid locator', () => {
  const text = 'First paragraph here.\n\nSecond paragraph follows.';
  const chunks = chunkText(text);
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0]?.seq, 0);
  assert.equal(text.slice(chunks[0]?.locator ?? -1, (chunks[0]?.locator ?? 0) + 5), 'First');
  assertAligned(text, chunks);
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
  assertAligned(text, chunks);
});

test('long paragraphs get distinct increasing locators aligned to their text', () => {
  const sentences = Array.from({ length: 40 }, (_, index) => `Marker ${index} explains sentence numbers clearly.`);
  const text = sentences.join(' ');
  const chunks = chunkText(text);
  assert.ok(chunks.length > 1);
  for (let index = 1; index < chunks.length; index += 1) {
    assert.ok(chunks[index]!.locator > chunks[index - 1]!.locator);
  }
  assertAligned(text, chunks);
  const marker = text.indexOf('Marker 25');
  assert.ok(chunks.some((chunk) => chunk.locator <= marker && marker < chunk.locator + chunk.text.length));
});

test('skips empty paragraphs and preserves word boundaries', () => {
  const text = 'Alpha beta.\n\n\n\nGamma delta.\n\n   \n\nEpsilon.';
  const chunks = chunkText(text);
  assert.equal(chunks.length, 1);
  assert.ok(chunks[0]!.text.includes('Alpha beta.'));
  assert.ok(chunks[0]!.text.includes('Epsilon.'));
  assertAligned(text, chunks);
});

test('chunker version is stable', () => {
  assert.equal(CHUNKER_VERSION, 'paragraph-v3');
});

test('markdown headings start a new structural segment', () => {
  const intro = 'intro '.repeat(160);
  const text = `${intro}\n\n## Renewal terms\n${'The clause continues. '.repeat(60)}`;
  const chunks = chunkText(text);
  const heading = text.indexOf('## Renewal terms');
  const chunk = chunks.find((entry) => entry.locator <= heading && heading < entry.locator + entry.text.length);
  assert.ok(chunk && chunk.text.includes('## Renewal terms'));
  assert.ok(!chunks[0]!.text.includes('## Renewal terms'));
  assertAligned(text, chunks);
});

test('a short preceding paragraph does not duplicate a later locator', () => {
  const text = `Short intro.\n\n${'Long body '.repeat(100)}`;
  const chunks = chunkText(text);
  assert.ok(chunks.length > 1);
  for (let index = 1; index < chunks.length; index += 1) {
    assert.ok(chunks[index]!.locator > chunks[index - 1]!.locator);
  }
  assert.ok(!chunks[1]!.text.startsWith('Short intro.'));
  assertAligned(text, chunks);
});
