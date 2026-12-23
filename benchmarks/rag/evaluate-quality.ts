import { readFileSync } from 'node:fs';
import { evidenceIsSufficient } from '../../src/rag/sufficiency.ts';
import { evalDocs, evalQuestions } from './corpus.ts';
import { buildChunks, evidenceFor, rankQuestion } from './harness.ts';
import { ABSTAIN_TEXT, contentTokens, evaluateQuality, type AnswerMap } from './quality.ts';

function normalizeToken(token: string): string {
  if (token.length <= 3) return token;
  return token.replace(/ies$/, 'y').replace(/s$/, '');
}

function extractiveAnswers(): AnswerMap {
  const chunks = buildChunks(evalDocs);
  const answers: Record<string, string> = {};
  for (const item of evalQuestions) {
    const evidence = evidenceFor(item.question, rankQuestion(item.question, chunks).slice(0, 6));
    if (!evidenceIsSufficient(item.question, evidence)) {
      answers[item.question] = ABSTAIN_TEXT;
      continue;
    }
    const terms = contentTokens(item.question).map(normalizeToken);
    let best: { text: string; id: string; score: number } | undefined;
    for (const entry of evidence) {
      const sentences = entry.excerpt.replace(/^…|…$/g, '').split(/(?<=[.!?])\s+|\n+/);
      for (const sentence of sentences) {
        const words = new Set(contentTokens(sentence).map(normalizeToken));
        const score = terms.filter((term) => words.has(term)).length;
        if (score > 0 && (!best || score > best.score)) best = { text: sentence.trim(), id: entry.id, score };
      }
    }
    answers[item.question] = best ? `${best.text} [${best.id}]` : ABSTAIN_TEXT;
  }
  return answers;
}

function loadAnswers(path: string): AnswerMap {
  const parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown;
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Answers file must be a JSON object mapping question text to answers.');
  }
  const answers: Record<string, string> = {};
  for (const [question, answer] of Object.entries(parsed)) {
    if (typeof answer !== 'string') throw new Error('Every answer must be a string.');
    answers[question] = answer;
  }
  return answers;
}

const argIndex = process.argv.indexOf('--answers');
const supplied = argIndex >= 0 ? process.argv[argIndex + 1] : undefined;
if (argIndex >= 0 && !supplied) {
  console.error('Usage: node benchmarks/rag/evaluate-quality.ts [--answers <file.json>]');
  process.exit(1);
}
const answers = supplied ? loadAnswers(supplied) : extractiveAnswers();
const metrics = evaluateQuality({ answers });

console.log(JSON.stringify({ source: supplied ?? 'extractive-baseline', ...metrics }, null, 2));

const failures: string[] = [];
if (metrics.requiredFactCoverage < 0.9) failures.push(`fact coverage ${metrics.requiredFactCoverage.toFixed(2)} < 0.90`);
if (metrics.citationRecall < 0.9) failures.push(`citation recall ${metrics.citationRecall.toFixed(2)} < 0.90`);
if (metrics.citationPrecision < 0.9) failures.push(`citation precision ${metrics.citationPrecision.toFixed(2)} < 0.90`);
if (metrics.locatorAccuracy < 0.9) failures.push(`locator accuracy ${metrics.locatorAccuracy.toFixed(2)} < 0.90`);
if (metrics.entailmentRate < 0.9) failures.push(`entailment ${metrics.entailmentRate.toFixed(2)} < 0.90`);
if (metrics.unsupportedAnswerRate > 0.05) failures.push(`unsupported answer rate ${metrics.unsupportedAnswerRate.toFixed(2)} > 0.05`);
if (metrics.abstentionAccuracy < 1) failures.push(`abstention ${metrics.abstentionAccuracy.toFixed(2)} < 1.00`);
if (failures.length > 0) {
  console.error(`RAG QUALITY EVAL FAILED: ${failures.join('; ')}`);
  process.exit(1);
}
console.log('RAG QUALITY EVAL PASSED');
