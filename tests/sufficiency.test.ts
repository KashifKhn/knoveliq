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

test('a moderate semantic score without term overlap still abstains', () => {
  assert.equal(evidenceIsSufficient('How much did income rise?', [evidence('Revenue increased by 12 percent.', SUFFICIENT_SIMILARITY - 0.12)]), false);
});

test('weak, unrelated evidence abstains in documents-only mode', () => {
  assert.equal(evidenceIsSufficient('What is the renewal date?', [evidence('The office opens at nine.')]), false);
});

test('a query made only of stopwords does not force abstention', () => {
  assert.equal(evidenceIsSufficient('what about the', [evidence('Anything at all.')]), true);
});

test('a single common term is not enough when the key entity is missing', () => {
  assert.equal(evidenceIsSufficient('Who approved the Mars budget?', [evidence('The approved budget is 120,000 credits.')]), false);
  assert.equal(evidenceIsSufficient('What is the lunar colony launch date?', [evidence('Project Aurora launches on 2026-03-14.')]), false);
});

test('a multi-term question with the named entity proceeds', () => {
  assert.equal(evidenceIsSufficient('When does Project Aurora launch?', [evidence('Project Aurora launches on 2026-03-14.')]), true);
});

test('substring collisions do not count as matching evidence', () => {
  assert.equal(evidenceIsSufficient('What is the rate?', [evidence('Our corporate strategy is clear.')]), false);
});

test('proper nouns in the first position or acronyms must appear in evidence', () => {
  assert.equal(evidenceIsSufficient('Mars budget?', [evidence('The approved budget is 120,000 credits.')]), false);
  assert.equal(evidenceIsSufficient('What is the NASA budget?', [evidence('The approved budget is 120,000 credits.')]), false);
  assert.equal(evidenceIsSufficient('What is the NASA budget?', [evidence('NASA approved the budget at 120,000 credits.')]), true);
});
