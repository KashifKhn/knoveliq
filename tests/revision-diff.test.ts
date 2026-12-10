import assert from 'node:assert/strict';
import { test } from 'node:test';
import { diffRevisions } from '../src/features/library/revision-diff.ts';

test('revision diff reports changed lines and keeps context', () => {
  const before = ['# Summary', 'Latency averaged 410ms.', 'All chunks stay encrypted.', 'Notes'].join('\n');
  const after = ['# Summary', 'Latency averaged 285ms.', 'All chunks stay encrypted.', 'Updated notes'].join('\n');
  const diff = diffRevisions(before, after);
  assert.equal(diff.added, 2);
  assert.equal(diff.removed, 2);
  assert.ok(diff.lines.some((line) => line.type === 'removed' && line.text.includes('410ms')));
  assert.ok(diff.lines.some((line) => line.type === 'added' && line.text.includes('285ms')));
  assert.ok(diff.lines.some((line) => line.type === 'context' && line.text === '# Summary'));
});

test('revision diff reports no changes for identical text', () => {
  const diff = diffRevisions('same\nlines', 'same\nlines');
  assert.equal(diff.added, 0);
  assert.equal(diff.removed, 0);
});

test('revision diff handles large changes without pairing every line', () => {
  const before = Array.from({ length: 250 }, (_, index) => `before ${index}`).join('\n');
  const after = Array.from({ length: 250 }, (_, index) => `after ${index}`).join('\n');
  const diff = diffRevisions(before, after);
  assert.equal(diff.added, 250);
  assert.equal(diff.removed, 250);
  assert.equal(diff.lines.length, 14);
});
