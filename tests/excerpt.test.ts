import assert from 'node:assert/strict';
import { test } from 'node:test';
import { excerptAroundQuery } from '../src/rag/excerpt.ts';

const body = `${'Filler sentence about margins. '.repeat(28)}The orichalcum threshold is 47 percent. ${'Trailing context about the corpus. '.repeat(10)}`;

test('keeps a match that would fall after a plain prefix truncation', () => {
  const excerpt = excerptAroundQuery(body, 'orichalcum threshold', 700);
  assert.ok(excerpt.includes('The orichalcum threshold is 47 percent.'));
  assert.ok(excerpt.length < body.length);
  assert.ok(excerpt.startsWith('…') || excerpt.startsWith('Filler'));
});

test('returns the original text when it already fits', () => {
  const short = 'A short passage about zirconium.';
  assert.equal(excerptAroundQuery(short, 'zirconium', 700), short);
});

test('falls back to a bounded prefix when no query term appears', () => {
  const excerpt = excerptAroundQuery(body, 'unmentioned', 700);
  assert.ok(excerpt.length <= 702);
  assert.ok(excerpt.endsWith('…'));
});
