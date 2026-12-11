import { keywordQuery } from '@/features/library/text';
import { chunks, documents, embeddings, models, type StoredModel } from '@/database/repositories';
import { catalogEntry } from '@/models/catalog';
import { cosine, fuse, type VectorHit } from './retrieval';
import type { Evidence } from './citations';

const VECTOR_LIMIT = 12;
const EVIDENCE_LIMIT = 6;
const EXCERPT_LIMIT = 700;
const MIN_SIMILARITY = 0.32;

export type RetrievalResult = { evidence: Evidence[]; vectorReady: boolean; localOnly: Set<number> };

export async function currentEmbeddingModel(): Promise<StoredModel | undefined> {
  const installed = await models.list();
  return installed.find((row) => row.purpose === 'embedding');
}

export async function retrieve(input: { query: string; documentIds: readonly number[]; questionVector?: Float32Array }): Promise<RetrievalResult> {
  const embeddingModel = await currentEmbeddingModel();
  const embeddingModelId = embeddingModel?.id;
  const match = keywordQuery(input.query);
  const keyword = match ? await chunks.keywordSearch(match, [...input.documentIds]) : [];
  let vectorReady = false;
  let vector: VectorHit[] = [];
  if (input.questionVector && embeddingModelId) {
    const entry = catalogEntry(embeddingModelId);
    if (entry?.embeddingDim) {
      const rows = await embeddings.load(embeddingModelId, entry.embeddingDim, [...input.documentIds]);
      vectorReady = rows.length > 0;
      vector = rows
        .map((row) => ({ chunkId: row.chunkId, documentId: row.documentId, similarity: cosine(input.questionVector!, row.vector) }))
        .filter((hit) => hit.similarity >= MIN_SIMILARITY)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, VECTOR_LIMIT);
    }
  }
  const fused = fuse(keyword, vector, EVIDENCE_LIMIT);
  const names = await documents.names([...new Set(fused.map((hit) => hit.documentId))]);
  const localOnly = await documents.localOnly([...names.keys()]);
  const evidence: Evidence[] = [];
  for (const hit of fused) {
    const chunk = keyword.find((row) => row.chunkId === hit.chunkId);
    const fallback = chunk ? undefined : await chunks.chunkText(hit.chunkId);
    const text = chunk?.text ?? fallback?.text;
    if (!text) continue;
    evidence.push({
      id: `S${evidence.length + 1}`,
      documentId: hit.documentId,
      documentName: names.get(hit.documentId) ?? 'Removed source',
      locator: chunk?.locator ?? fallback?.locator ?? 0,
      revision: chunk?.revision ?? fallback?.revision,
      excerpt: text.length > EXCERPT_LIMIT ? `${text.slice(0, EXCERPT_LIMIT)}…` : text,
    });
  }
  return { evidence, vectorReady, localOnly };
}
