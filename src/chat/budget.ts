import type { Evidence } from '@/rag/citations';
import type { PromptTurn } from './prompt';

export const CHARS_PER_TOKEN = 4;
const OVERHEAD_TOKENS = 256;
const MIN_BUDGET_CHARS = 1200;

export function contextCharBudget(contextTokens: number, maxOutputTokens: number): number {
  const inputTokens = contextTokens - maxOutputTokens - OVERHEAD_TOKENS;
  return Math.max(MIN_BUDGET_CHARS, Math.floor(inputTokens * CHARS_PER_TOKEN));
}

export function fitHistory<T extends { content: string }>(history: readonly T[], budgetChars: number): T[] {
  const kept: T[] = [];
  let used = 0;
  for (let index = history.length - 1; index >= 0; index -= 1) {
    const turn = history[index]!;
    const cost = turn.content.length + 16;
    if (used + cost > budgetChars) break;
    kept.unshift(turn);
    used += cost;
  }
  return kept;
}

export async function fitPromptToTokens<T extends { prompt: string }>(input: {
  history: readonly PromptTurn[];
  evidence: readonly Evidence[];
  build: (history: readonly PromptTurn[], evidence: readonly Evidence[]) => T;
  count: (prompt: string) => Promise<number>;
  maxTokens: number;
}): Promise<{ spec: T; tokens: number; history: PromptTurn[]; evidence: Evidence[] }> {
  let history = [...input.history];
  let evidence = [...input.evidence];
  let spec = input.build(history, evidence);
  let tokens = await input.count(spec.prompt);
  while (tokens > input.maxTokens && (evidence.length > 0 || history.length > 0)) {
    if (evidence.length > 0) evidence = evidence.slice(0, -1);
    else history = history.slice(1);
    spec = input.build(history, evidence);
    tokens = await input.count(spec.prompt);
  }
  if (tokens > input.maxTokens) throw new Error('This question is too long for the selected model context.');
  return { spec, tokens, history, evidence };
}

export function fitEvidence(evidence: readonly Evidence[], budgetChars: number): Evidence[] {
  const kept: Evidence[] = [];
  let used = 0;
  for (const entry of evidence) {
    const base = entry.documentName.length + 16;
    const remaining = budgetChars - used - base;
    if (remaining <= 0) break;
    if (entry.excerpt.length <= remaining) {
      kept.push(entry);
      used += base + entry.excerpt.length;
      continue;
    }
    if (kept.length === 0) kept.push({ ...entry, excerpt: entry.excerpt.slice(0, remaining) });
    break;
  }
  return kept;
}
