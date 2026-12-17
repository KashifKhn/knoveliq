import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildPrompt, buildQuestion, composeSystem, abstainMessage, type PromptTurn } from '../src/chat/prompt.ts';
import type { Evidence } from '../src/rag/citations.ts';

const evidence: Evidence[] = [
  { id: 'S1', documentId: 1, documentName: 'notes.txt', locator: 0, excerpt: 'Revenue rose in Q3.' },
];
const history: PromptTurn[] = [{ role: 'user', content: 'Hello' }, { role: 'assistant', content: 'Hi there' }];

test('chatml template wraps system, history and question', () => {
  const spec = buildPrompt('chatml', { mode: 'general', history, question: 'What is 2+2?' });
  assert.ok(spec.prompt.startsWith('<|im_start|>system\n'));
  assert.ok(spec.prompt.includes('<|im_start|>user\nWhat is 2+2?<|im_end|>'));
  assert.ok(spec.prompt.endsWith('<|im_start|>assistant\n'));
  assert.deepEqual(spec.stops, ['<|im_end|>']);
});

test('llama3 template uses its own delimiters', () => {
  const spec = buildPrompt('llama3', { mode: 'general', history: [], question: 'Hi' });
  assert.ok(spec.prompt.includes('<|start_header_id|>user<|end_header_id|>'));
  assert.ok(spec.prompt.endsWith('<|start_header_id|>assistant<|end_header_id|>\n\n'));
  assert.deepEqual(spec.stops, ['<|eot_id|>']);
});

test('documents mode demands citations and includes the source block', () => {
  const spec = buildPrompt('chatml', { mode: 'documents', history: [], question: 'How did revenue do?', evidence });
  assert.ok(spec.prompt.includes('[S1] notes.txt: Revenue rose in Q3.'));
  assert.ok(spec.prompt.includes('reply exactly: I could not find supporting evidence'));
  const question = buildQuestion('documents', 'How did revenue do?', evidence);
  assert.ok(question.includes('[S1]'));
});

test('general mode never adds sources', () => {
  const question = buildQuestion('general', 'Hi', evidence);
  assert.equal(question, 'Hi');
});

test('general system prompt does not claim on-device execution', () => {
  const system = composeSystem('general');
  assert.ok(!/entirely on the user's device/i.test(system));
  assert.ok(/Answer directly and honestly/.test(system));
});

test('mixed mode allows general knowledge with citations', () => {
  const spec = buildPrompt('chatml', { mode: 'mixed', history: [], question: 'Q', evidence });
  assert.ok(spec.prompt.includes('Never invent source labels'));
});

test('persona and saved memory compose above the grounding contract', () => {
  const system = composeSystem('documents', 'Be Socratic.', ['I am preparing for an exam.']);
  assert.ok(system.startsWith('Be Socratic.'));
  assert.ok(system.includes('Saved facts the user chose to remember:'));
  assert.ok(system.includes('- I am preparing for an exam.'));
  assert.ok(system.includes('Cite every claim with its source label'));
});

test('memory is included in the built prompt', () => {
  const spec = buildPrompt('chatml', { mode: 'general', history: [], question: 'Hi', memory: ['Prefers concise answers.'] });
  assert.ok(spec.prompt.includes('- Prefers concise answers.'));
});

test('abstain message matches the enforced system contract', () => {
  assert.equal(abstainMessage, 'I could not find supporting evidence in your selected sources.');
});
