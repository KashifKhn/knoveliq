import type { Evidence } from '@/rag/citations';

export type ChatMode = 'general' | 'documents' | 'mixed';
export type PromptTurn = { role: 'user' | 'assistant'; content: string };
export type PromptSpec = { prompt: string; stops: string[] };

const ABSTAIN = 'I could not find supporting evidence in your selected sources.';

export const abstainMessage = ABSTAIN;

export function systemPrompt(mode: ChatMode): string {
  if (mode === 'documents') {
    return 'You are Knoveliq, a private assistant. Answer using only the numbered sources provided in the conversation. Cite every claim with its source label in brackets, like [S1]. If the sources do not contain enough information, reply exactly: I could not find supporting evidence in your selected sources.';
  }
  if (mode === 'mixed') {
    return 'You are Knoveliq, a private assistant. Use the numbered sources when they help and cite them with their labels in brackets, like [S1]. For information not found in the sources, answer from general knowledge without citations. Never invent source labels.';
  }
  return 'You are Knoveliq, a private assistant that runs entirely on the user\'s device. Answer directly and honestly. If you are unsure, say so.';
}

function sourceBlock(evidence: readonly Evidence[]): string {
  return ['', 'Sources:', ...evidence.map((entry) => `[${entry.id}] ${entry.documentName}: ${entry.excerpt}`), ''].join('\n');
}

export function buildQuestion(mode: ChatMode, question: string, evidence?: readonly Evidence[]): string {
  if (mode === 'general' || !evidence || evidence.length === 0) return question;
  return `${question}\n${sourceBlock(evidence)}`;
}

export function buildPrompt(template: 'chatml' | 'llama3', input: {
  mode: ChatMode;
  history: readonly PromptTurn[];
  question: string;
  evidence?: readonly Evidence[];
}): PromptSpec {
  const system = systemPrompt(input.mode);
  const question = buildQuestion(input.mode, input.question, input.evidence);
  const turns = (template === 'chatml'
    ? (role: string, content: string) => `<|im_start|>${role}\n${content}<|im_end|>\n`
    : (role: string, content: string) => `<|start_header_id|>${role}<|end_header_id|>\n\n${content}<|eot_id|>\n\n`);
  const body = `${turns('system', system)}${input.history.map((turn) => turns(turn.role, turn.content)).join('')}${turns('user', question)}${template === 'chatml' ? '<|im_start|>assistant\n' : '<|start_header_id|>assistant<|end_header_id|>\n\n'}`;
  return { prompt: body, stops: template === 'chatml' ? ['<|im_end|>'] : ['<|eot_id|>'] };
}
