import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PART_SIZE, partIndexForLocator, partStart, splitDocument } from '../src/features/library/document-parts.ts';

test('splitting a document preserves the exact text so locators stay valid', () => {
  const body = `${'a'.repeat(2000)}\n${'b'.repeat(2000)}`;
  const parts = splitDocument(body);
  assert.ok(parts.length > 1);
  assert.equal(parts.join(''), body);
  for (const part of parts) assert.ok(part.length <= PART_SIZE);
});

test('an empty or short document becomes one part', () => {
  assert.deepEqual(splitDocument(''), []);
  assert.deepEqual(splitDocument('short text'), ['short text']);
});

test('part index maps a character locator to its part', () => {
  const parts = ['0123456789', 'abcdefghij'];
  assert.equal(partIndexForLocator(parts, undefined), 0);
  assert.equal(partIndexForLocator(parts, 0), 0);
  assert.equal(partIndexForLocator(parts, 9), 0);
  assert.equal(partIndexForLocator(parts, 10), 1);
  assert.equal(partIndexForLocator(parts, 19), 1);
  assert.equal(partIndexForLocator(parts, 999), 1);
});

test('part start returns the cumulative character offset', () => {
  const parts = ['abc', 'de', 'f'];
  assert.equal(partStart(parts, 0), 0);
  assert.equal(partStart(parts, 1), 3);
  assert.equal(partStart(parts, 2), 5);
  assert.equal(partStart(parts, 99), 6);
});
