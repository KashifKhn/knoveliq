import { excerptBody } from '../../src/rag/excerpt.ts';
import type { Evidence } from '../../src/rag/citations.ts';
import { evalDocs, evalQuestions, type EvalDoc, type EvalQuestion } from './corpus.ts';
import { buildChunks, evidenceFor, rankQuestion } from './harness.ts';

export const ABSTAIN_TEXT = 'I could not find supporting evidence in your selected sources.';

export type AnswerMap = Readonly<Record<string, string>>;

export type QualityMetrics = {
  corpusDocuments: number;
  questions: number;
  answerable: number;
  abstain: number;
  answeredRate: number;
  requiredFactCoverage: number;
  citationPrecision: number;
  citationRecall: number;
  citationValidity: number;
  locatorAccuracy: number;
  entailmentRate: number;
  unsupportedAnswerRate: number;
  abstentionAccuracy: number;
  totalClaims: number;
  supportedClaims: number;
  unsupportedAnswers: number;
};

const STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'if', 'then', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'to', 'of', 'in', 'on', 'at', 'for', 'by', 'with', 'from', 'as', 'that', 'this', 'it', 'its', 'into',
  'about', 'than', 'so', 'such', 'their', 'there', 'they', 'we', 'you', 'your', 'our', 'i', 'he', 'she',
  'his', 'her', 'them', 'not', 'no', 'do', 'does', 'did', 'has', 'have', 'had', 'can', 'could', 'should',
  'would', 'will', 'may', 'might', 'must', 'also', 'very', 'more', 'most', 'less', 'least',
]);

function tokens(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+(?:[.,/_-][\p{L}\p{N}]+)*/gu) ?? [];
}

export function contentTokens(text: string): string[] {
  return [...new Set(tokens(text).filter((token) => !STOPWORDS.has(token)))];
}

export function isAbstention(answer: string): boolean {
  return answer.trim().toLowerCase().startsWith('i could not find supporting evidence');
}

export function splitClaims(answer: string): string[] {
  return answer
    .replace(/\[S\d+\]/g, ' ')
    .split(/\n+|(?<=[.!?])\s+/u)
    .map((claim) => claim.trim())
    .filter((claim) => claim.length > 2 && contentTokens(claim).length > 0);
}

export function claimSupported(claim: string, evidence: readonly Evidence[]): boolean {
  const terms = contentTokens(claim);
  if (terms.length === 0) return true;
  const haystack = new Set(contentTokens(evidence.map((entry) => entry.excerpt).join(' ')));
  const numbers = terms.filter((term) => /\d/.test(term));
  if (!numbers.every((number) => haystack.has(number))) return false;
  const hits = terms.filter((term) => haystack.has(term)).length;
  return hits / terms.length >= 0.85;
}

function parseCitations(answer: string, evidence: readonly Evidence[]) {
  const byId = new Map(evidence.map((entry) => [entry.id, entry]));
  const ids = [...new Set([...answer.matchAll(/\[S(\d+)\]/g)].map((match) => `S${match[1]}`))];
  const cited: Evidence[] = [];
  const invalid: string[] = [];
  for (const id of ids) {
    const entry = byId.get(id);
    if (entry) cited.push(entry);
    else invalid.push(id);
  }
  return { cited, invalid };
}

function spanContainsPhrase(evidence: Evidence, phrase: string, body: string | undefined): boolean {
  if (!body) return false;
  const needle = phrase.toLowerCase();
  if (!evidence.excerpt.toLowerCase().includes(needle)) return false;
  const end = evidence.end ?? evidence.locator + excerptBody(evidence.excerpt).length;
  return body.slice(evidence.locator, end).toLowerCase().includes(needle);
}

export function evaluateQuality(input: {
  answers: AnswerMap;
  questions?: readonly EvalQuestion[];
  docs?: readonly EvalDoc[];
}): QualityMetrics {
  const docs = input.docs ?? evalDocs;
  const questions = input.questions ?? evalQuestions;
  const bodies = new Map(docs.map((doc) => [doc.id, doc.body]));
  const chunks = buildChunks(docs);

  let answerable = 0;
  let abstain = 0;
  let answered = 0;
  let requiredFacts = 0;
  let supportingCitationQuestions = 0;
  let citationPrecisionSum = 0;
  let locatorCorrect = 0;
  let abstentionOk = 0;
  let totalCitationIds = 0;
  let validCitationIds = 0;
  let totalClaims = 0;
  let supportedClaims = 0;
  let unsupportedAnswers = 0;

  for (const item of questions) {
    const answer = input.answers[item.question] ?? '';
    const evidence = evidenceFor(item.question, rankQuestion(item.question, chunks).slice(0, 6));
    const abstained = isAbstention(answer);
    const claims = abstained ? [] : splitClaims(answer);
    const { cited, invalid } = parseCitations(answer, evidence);
    totalCitationIds += cited.length + invalid.length;
    validCitationIds += cited.length;

    if (item.documentId === null) {
      abstain += 1;
      if (abstained && claims.length === 0) abstentionOk += 1;
      else {
        unsupportedAnswers += 1;
        totalClaims += Math.max(claims.length, 1);
      }
      continue;
    }

    answerable += 1;
    if (abstained || claims.length === 0) {
      unsupportedAnswers += 1;
      continue;
    }
    answered += 1;
    const supporting = cited.filter((entry) => entry.documentId === item.documentId);
    const supportingIds = new Set(supporting.map((entry) => entry.id));
    const citationPrecision = cited.length === 0 ? 0 : supporting.filter((entry) => supportingIds.has(entry.id)).length / cited.length;
    citationPrecisionSum += citationPrecision;
    const hasSupportingCitation = supporting.length > 0;
    if (hasSupportingCitation) supportingCitationQuestions += 1;

    const normalizedAnswer = answer.toLowerCase().replace(/\s+/g, ' ');
    const factsCovered = item.expected.every((phrase) => normalizedAnswer.includes(phrase.toLowerCase()));
    if (factsCovered) requiredFacts += 1;

    const located = supporting.some((entry) =>
      item.expected.some((phrase) => spanContainsPhrase(entry, phrase, bodies.get(entry.documentId))));
    if (located) locatorCorrect += 1;

    const claimSupport = claims.map((claim) => ({ claim, supported: claimSupported(claim, cited) }));
    totalClaims += claims.length;
    const supported = claimSupport.filter((entry) => entry.supported).length;
    supportedClaims += supported;

    if (supported < claims.length || !hasSupportingCitation || invalid.length > 0 || !factsCovered) {
      unsupportedAnswers += 1;
    }
  }

  return {
    corpusDocuments: docs.length,
    questions: questions.length,
    answerable,
    abstain,
    answeredRate: answerable === 0 ? 1 : answered / answerable,
    requiredFactCoverage: answerable === 0 ? 1 : requiredFacts / answerable,
    citationPrecision: answerable === 0 ? 1 : citationPrecisionSum / answerable,
    citationRecall: answerable === 0 ? 1 : supportingCitationQuestions / answerable,
    citationValidity: totalCitationIds === 0 ? 1 : validCitationIds / totalCitationIds,
    locatorAccuracy: answerable === 0 ? 1 : locatorCorrect / answerable,
    entailmentRate: totalClaims === 0 ? 1 : supportedClaims / totalClaims,
    unsupportedAnswerRate: questions.length === 0 ? 0 : unsupportedAnswers / questions.length,
    abstentionAccuracy: abstain === 0 ? 1 : abstentionOk / abstain,
    totalClaims,
    supportedClaims,
    unsupportedAnswers,
  };
}
