import type { Evidence } from '@/rag/citations';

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
