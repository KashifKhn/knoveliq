import assert from 'node:assert/strict';
import { test } from 'node:test';
import { excerptAroundQuery, locateExcerpt } from '../src/rag/excerpt.ts';

const body = `${'Filler sentence about margins. '.repeat(28)}The orichalcum threshold is 47 percent. ${'Trailing context about the corpus. '.repeat(10)}`;

test('keeps a match that would fall after a plain prefix truncation', () => {
  const excerpt = excerptAroundQuery(body, 'orichalcum threshold', 700);
  assert.ok(excerpt.text.includes('The orichalcum threshold is 47 percent.'));
  assert.ok(excerpt.text.length < body.length);
  assert.ok(excerpt.text.startsWith('…') || excerpt.text.startsWith('Filler'));
  assert.ok(body.slice(excerpt.start, excerpt.end).trim().includes('orichalcum threshold'));
});

test('returns the original text and full span when it already fits', () => {
  const short = 'A short passage about zirconium.';
  const excerpt = excerptAroundQuery(short, 'zirconium', 700);
  assert.deepEqual(excerpt, { text: short, start: 0, end: short.length });
});

test('trimmed excerpts keep start and end aligned to their text', () => {
  const text = `   ${'space '.repeat(120)}   the answer is zirconium   ${'tail '.repeat(120)}`;
  const excerpt = excerptAroundQuery(text, 'zirconium', 300);
  const needle = excerpt.text.replace(/^…/, '').replace(/…$/, '').trim();
  assert.equal(text.slice(excerpt.start, excerpt.end), needle);
  assert.ok(excerpt.text.includes('zirconium'));
});

test('falls back to a bounded prefix when no query term appears', () => {
  const excerpt = excerptAroundQuery(body, 'unmentioned', 700);
  assert.ok(excerpt.text.length <= 702);
  assert.ok(excerpt.text.endsWith('…'));
  assert.equal(excerpt.start, 0);
  assert.ok(excerpt.end <= 700);
});

test('locates an excerpt in the document body near the chunk locator', () => {
  const document = `${'filler '.repeat(200)}The exact clause is 47 percent. ${'tail '.repeat(40)}`;
  const near = document.indexOf('The exact clause');
  const located = locateExcerpt(document, '…The exact clause is 47 percent.…', near);
  assert.equal(located, near);
});

test('falls back to a shorter exact prefix when the chunk overlap is synthetic', () => {
  const document = `First paragraph.\n\nSecond paragraph with the clause.`;
  const located = locateExcerpt(document, '…First paragraph.\nSecond paragraph…', 0);
  assert.equal(located, 0);
});

test('a full chunk is not truncated when it fits the evidence limit', () => {
  const text = `${'prefix '.repeat(70)}the answer is 42 ${'suffix '.repeat(70)}`;
  assert.ok(text.length > 700 && text.length <= 1021);
  const excerpt = excerptAroundQuery(text, 'unrelated paraphrase', 1021);
  assert.deepEqual(excerpt, { text, start: 0, end: text.length });
});

