import test from 'node:test';
import assert from 'node:assert/strict';
import { executionTone, resolveEffectiveMode } from '../src/features/workspace/effective-mode.ts';

test('provider-disabled builds always present sealed policy', () => {
  assert.equal(resolveEffectiveMode('sealed', false), 'sealed');
  assert.equal(resolveEffectiveMode('cloud', false), 'sealed');
  assert.equal(resolveEffectiveMode('home', false), 'sealed');
});

test('provider-enabled builds present the stored mode', () => {
  assert.equal(resolveEffectiveMode('sealed', true), 'sealed');
  assert.equal(resolveEffectiveMode('cloud', true), 'cloud');
  assert.equal(resolveEffectiveMode('home', true), 'home');
});

test('execution tones map to the three distinct privacy colours', () => {
  assert.equal(executionTone('sealed'), 'sealed');
  assert.equal(executionTone('cloud'), 'open');
  assert.equal(executionTone('home'), 'home');
});
