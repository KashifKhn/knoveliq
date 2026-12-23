import type { Evidence } from './citations';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'what', 'when', 'where', 'who', 'why', 'how',
  'does', 'did', 'is', 'are', 'was', 'were', 'this', 'that', 'these', 'those',
  'from', 'into', 'about', 'have', 'has', 'had', 'will', 'would', 'could',
  'should', 'can', 'you', 'your', 'our', 'their', 'its', 'not', 'but', 'all',
]);

const QUESTION_STARTS = new Set([
  'summarize', 'explain', 'compare', 'list', 'give', 'tell', 'show', 'find', 'describe', 'define',
  'name', 'please', 'create', 'write', 'draft', 'answer', 'check', 'review', 'state', 'produce',
]);

const TERM = /[\p{L}\p{N}\p{M}]+/gu;

export const SUFFICIENT_SIMILARITY = 0.62;

function termsOf(question: string): string[] {
  return [...new Set((question.match(TERM) ?? [])
    .map((term) => term.toLowerCase())
    .filter((term) => term.length >= 3 && !STOPWORDS.has(term)))]
    .slice(0, 12);
}

function properNounsOf(question: string): string[] {
  const tokens = question.match(TERM) ?? [];
  return [...new Set(tokens
    .filter((token) => /^\p{Lu}/u.test(token))
    .map((token) => token.toLowerCase())
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token) && !QUESTION_STARTS.has(token)))];
}

export function evidenceIsSufficient(question: string, evidence: readonly Evidence[]): boolean {
  if (evidence.length === 0) return false;
  const terms = termsOf(question);
  if (terms.length === 0) return true;
  const evidenceTokens = new Set(evidence.flatMap((entry) => (entry.excerpt.toLowerCase().match(TERM) ?? [])));
  const properNouns = properNounsOf(question);
  if (properNouns.some((name) => !evidenceTokens.has(name))) return false;
  const matched = terms.filter((term) => evidenceTokens.has(term)).length;
  if (matched >= Math.ceil(terms.length / 2)) return true;
  return evidence.some((entry) => (entry.similarity ?? 0) >= SUFFICIENT_SIMILARITY);
}
