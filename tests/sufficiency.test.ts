import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Evidence } from '../src/rag/citations.ts';
import { evidenceIsSufficient, SUFFICIENT_SIMILARITY } from '../src/rag/sufficiency.ts';

const evidence = (excerpt: string, similarity?: number): Evidence => ({
  id: 'S1',
  documentId: 1,
  documentName: 'doc.txt',
  locator: 0,
  excerpt,
  similarity,
});

test('a documents-only answer proceeds when the evidence contains the asked term', () => {
  assert.equal(evidenceIsSufficient('What is the renewal date?', [evidence('The renewal date is March 3.')]), true);
});

test('a strong semantic match can support a paraphrase', () => {
  assert.equal(evidenceIsSufficient('How much did income rise?', [evidence('Revenue increased by 12 percent.', SUFFICIENT_SIMILARITY)]), true);
});

test('weak, unrelated evidence abstains in documents-only mode', () => {
  assert.equal(evidenceIsSufficient('What is the renewal date?', [evidence('The office opens at nine.')]), false);
});

test('a query made only of stopwords does not force abstention', () => {
  assert.equal(evidenceIsSufficient('what about the', [evidence('Anything at all.')]), true);
});
