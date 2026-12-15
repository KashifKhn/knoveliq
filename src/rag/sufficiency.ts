import type { Evidence } from './citations';

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'what', 'when', 'where', 'who', 'why', 'how',
  'does', 'did', 'is', 'are', 'was', 'were', 'this', 'that', 'these', 'those',
  'from', 'into', 'about', 'have', 'has', 'had', 'will', 'would', 'could',
  'should', 'can', 'you', 'your', 'our', 'their', 'its', 'not', 'but', 'all',
]);

export const SUFFICIENT_SIMILARITY = 0.62;

export function evidenceIsSufficient(question: string, evidence: readonly Evidence[]): boolean {
  if (evidence.length === 0) return false;
  const terms = [...new Set((question.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [])
    .map((term) => term.toLowerCase())
    .filter((term) => term.length >= 3 && !STOPWORDS.has(term)))]
    .slice(0, 12);
  if (terms.length === 0) return true;
  const haystack = evidence.map((entry) => entry.excerpt.toLowerCase()).join('\n');
  const properNouns = question.split(/\s+/).slice(1)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((word) => /^[A-Z][a-z]{2,}$/.test(word))
    .map((word) => word.toLowerCase());
  if (properNouns.some((name) => !haystack.includes(name))) return false;
  const matched = terms.filter((term) => haystack.includes(term)).length;
  if (matched >= Math.ceil(terms.length / 2)) return true;
  return evidence.some((entry) => (entry.similarity ?? 0) >= SUFFICIENT_SIMILARITY);
}
