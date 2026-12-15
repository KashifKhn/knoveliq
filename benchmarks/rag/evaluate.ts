import { chunkText } from '../../src/rag/chunker.ts';
import { chunkExcerpt } from '../../src/rag/excerpt.ts';
import { keywordQuery } from '../../src/features/library/text.ts';
import { evidenceIsSufficient } from '../../src/rag/sufficiency.ts';
import type { Evidence } from '../../src/rag/citations.ts';
import { evalDocs, evalQuestions } from './corpus.ts';

type ChunkHit = { documentId: number; documentName: string; body: string; seq: number; locator: number; text: string };

const chunks: ChunkHit[] = evalDocs.flatMap((doc) => chunkText(doc.body).map((chunk) => ({
  documentId: doc.id,
  documentName: doc.name,
  body: doc.body,
  seq: chunk.seq,
  locator: chunk.locator,
  text: chunk.text,
})));

function queryTerms(question: string): string[] {
  return keywordQuery(question)
    .split(/\s+OR\s+/)
    .map((term) => term.replace(/^"|"$/g, '').toLowerCase())
    .filter((term) => term.length > 0 && term !== 'or');
}

function rank(question: string): ChunkHit[] {
  const terms = queryTerms(question);
  if (terms.length === 0) return [];
  return chunks
    .map((chunk) => {
      const haystack = chunk.text.toLowerCase();
      const score = terms.reduce((total, term) => total + (haystack.includes(term) ? 1 : 0), 0);
      return { chunk, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.chunk.documentId - b.chunk.documentId || a.chunk.seq - b.chunk.seq)
    .map((entry) => entry.chunk);
}

function evidenceFor(question: string, hits: readonly ChunkHit[]): Evidence[] {
  return hits.map((hit, index) => {
    const excerpt = chunkExcerpt(hit.body, question, hit.locator, hit.text, 1200);
    return {
      id: `S${index + 1}`,
      documentId: hit.documentId,
      documentName: hit.documentName,
      locator: excerpt.start,
      end: excerpt.end,
      excerpt: excerpt.text,
    };
  });
}

let recall1 = 0;
let recall3 = 0;
let locatorOk = 0;
let locatorTotal = 0;
let abstainOk = 0;
let abstainTotal = 0;
const rows: string[] = [];

for (const item of evalQuestions) {
  const hits = rank(item.question);
  const top = hits.slice(0, 3);
  const answerable = item.documentId !== null;
  const hit1 = answerable && top[0]?.documentId === item.documentId;
  const hit3 = answerable && top.some((hit) => hit.documentId === item.documentId);
  if (hit1) recall1 += 1;
  if (hit3) recall3 += 1;

  if (answerable) {
    const target = top.find((hit) => hit.documentId === item.documentId);
    const excerpt = target ? chunkExcerpt(target.body, item.question, target.locator, target.text, 1200) : null;
    const located = Boolean(excerpt && item.expected.every((phrase) => excerpt.text.toLowerCase().includes(phrase.toLowerCase())));
    if (located) locatorOk += 1;
    locatorTotal += 1;
  }

  const sufficient = evidenceIsSufficient(item.question, evidenceFor(item.question, top));
  if (answerable === sufficient) abstainOk += 1;
  abstainTotal += 1;

  rows.push(`${answerable ? 'answer ' : 'abstain'} | recall@3=${hit3 ? 'yes' : 'no '} | sufficient=${sufficient ? 'yes' : 'no '} | ${item.question}`);
}

const answerableCount = evalQuestions.filter((item) => item.documentId !== null).length;
const metrics = {
  corpusDocuments: evalDocs.length,
  questions: evalQuestions.length,
  answerable: answerableCount,
  abstain: evalQuestions.length - answerableCount,
  recallAt1: recall1 / answerableCount,
  recallAt3: recall3 / answerableCount,
  locatorCorrectness: locatorTotal === 0 ? 1 : locatorOk / locatorTotal,
  abstentionAccuracy: abstainOk / abstainTotal,
};

console.log(rows.join('\n'));
console.log(JSON.stringify(metrics, null, 2));

const failures: string[] = [];
if (metrics.recallAt3 < 0.9) failures.push(`recall@3 ${metrics.recallAt3.toFixed(2)} < 0.90`);
if (metrics.locatorCorrectness < 0.9) failures.push(`locator ${metrics.locatorCorrectness.toFixed(2)} < 0.90`);
if (metrics.abstentionAccuracy < 1) failures.push(`abstention ${metrics.abstentionAccuracy.toFixed(2)} < 1.00`);
if (failures.length > 0) {
  console.error(`RAG EVAL FAILED: ${failures.join('; ')}`);
  process.exit(1);
}
console.log('RAG EVAL PASSED');
