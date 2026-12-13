import assert from 'node:assert/strict';
import { test } from 'node:test';
import { permittedFacts, permittedText } from '../src/chat/provenance.ts';

test('restricted persona text never enters an outbound prompt', () => {
  assert.equal(permittedText({ body: 'private persona', restricted: true }), undefined);
  assert.equal(permittedText({ body: 'public persona', restricted: false }), 'public persona');
  assert.equal(permittedText(undefined), undefined);
});

test('restricted memory facts are filtered while preserving order', () => {
  assert.deepEqual(permittedFacts([
    { body: 'one', restricted: false },
    { body: 'two', restricted: true },
    { body: 'three', restricted: false },
  ]), ['one', 'three']);
});
