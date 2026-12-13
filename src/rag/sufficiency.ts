import type { Evidence } from './citations';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'what', 'when', 'where', 'who', 'why', 'how',
  'does', 'did', 'is', 'are', 'was', 'were', 'this', 'that', 'these', 'those',
  'from', 'into', 'about', 'have', 'has', 'had', 'will', 'would', 'could',
  'should', 'can', 'you', 'your', 'our', 'their', 'its', 'not', 'but', 'all',
]);

export const SUFFICIENT_SIMILARITY = 0.45;

export function evidenceIsSufficient(question: string, evidence: readonly Evidence[]): boolean {
  if (evidence.length === 0) return false;
  const terms = [...new Set((question.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [])
    .map((term) => term.toLowerCase())
    .filter((term) => term.length >= 3 && !STOPWORDS.has(term)))]
    .slice(0, 12);
  if (terms.length === 0) return true;
  if (evidence.some((entry) => terms.some((term) => entry.excerpt.toLowerCase().includes(term)))) return true;
  return evidence.some((entry) => (entry.similarity ?? 0) >= SUFFICIENT_SIMILARITY);
}
