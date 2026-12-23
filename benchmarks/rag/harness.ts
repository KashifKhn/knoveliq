import { chunkText } from '../../src/rag/chunker.ts';
import { chunkExcerpt } from '../../src/rag/excerpt.ts';
import { keywordQuery } from '../../src/features/library/text.ts';
import type { Evidence } from '../../src/rag/citations.ts';
import type { EvalDoc } from './corpus.ts';

export type ChunkHit = { documentId: number; documentName: string; body: string; seq: number; locator: number; text: string };

export function buildChunks(docs: readonly EvalDoc[]): ChunkHit[] {
  return docs.flatMap((doc) => chunkText(doc.body).map((chunk) => ({
    documentId: doc.id,
    documentName: doc.name,
    body: doc.body,
    seq: chunk.seq,
    locator: chunk.locator,
    text: chunk.text,
  })));
}

function queryTerms(question: string): string[] {
  return keywordQuery(question)
    .split(/\s+OR\s+/)
    .map((term) => term.replace(/^"|"$/g, '').toLowerCase())
    .filter((term) => term.length > 0 && term !== 'or');
}

export function rankQuestion(question: string, chunks: readonly ChunkHit[]): ChunkHit[] {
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

export function evidenceFor(question: string, hits: readonly ChunkHit[], limit = 1200): Evidence[] {
  return hits.map((hit, index) => {
    const excerpt = chunkExcerpt(hit.body, question, hit.locator, hit.text, limit);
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
