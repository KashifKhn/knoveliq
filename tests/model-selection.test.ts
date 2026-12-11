import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseGenerationModel } from '../src/features/chats/model-selection.ts';

const installed = [
  { id: 'embed', purpose: 'embedding' },
  { id: 'small', purpose: 'generation' },
  { id: 'large', purpose: 'generation' },
];

test('the chat model wins when it is installed', () => {
  assert.equal(chooseGenerationModel(installed, 'large', 'small')?.id, 'large');
});

test('the workspace default is used when the chat has no model', () => {
  assert.equal(chooseGenerationModel(installed, null, 'large')?.id, 'large');
});

test('it falls back to the first generation model and ignores embedding models', () => {
  assert.equal(chooseGenerationModel(installed, null, undefined)?.id, 'small');
  assert.equal(chooseGenerationModel([{ id: 'embed', purpose: 'embedding' }], null, undefined), undefined);
});
