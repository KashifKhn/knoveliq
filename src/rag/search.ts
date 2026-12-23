import { keywordQuery } from '@/features/library/text';
import { chunks, documents, embeddings, models, type StoredModel } from '@/database/repositories';
import { database } from '@/database/open';
import { vectorEngineStatus } from '@/database/vectors';
import { catalogEntry } from '@/models/catalog';
import { cosine, fuse, pickEmbeddingModel, type VectorHit } from './retrieval';
import { MAX_COSINE_DISTANCE, MIN_SIMILARITY, VECTOR_LIMIT, similarityFromDistance } from './vector';
import { chunkExcerpt, excerptBody, locateExcerpt } from './excerpt';
import { CHUNK_OVERLAP, CHUNK_TARGET } from './chunker';
import type { Evidence } from './citations';

const EVIDENCE_LIMIT = 6;
const EXCERPT_LIMIT = CHUNK_TARGET + CHUNK_OVERLAP + 1;

export type RetrievalResult = { evidence: Evidence[]; vectorReady: boolean; localOnly: Set<number>; vectorEngine: 'native' | 'js' };

type VectorScore = { hits: VectorHit[]; ready: boolean; engine: 'native' | 'js' };

export async function currentEmbeddingModel(): Promise<StoredModel | undefined> {
  return pickEmbeddingModel(await models.list());
}

async function scoreVectors(input: { modelId: string; dim: number; query: Float32Array; scopeIds: readonly number[] }): Promise<VectorScore> {
  const status = await vectorEngineStatus(await database());
  if (status.ready) {
    try {
      const rows = await embeddings.nativeSearch({
        modelId: input.modelId,
        dim: input.dim,
        vector: input.query,
        scopeIds: input.scopeIds,
        maxDistance: MAX_COSINE_DISTANCE,
        limit: VECTOR_LIMIT,
      });
      const ready = rows.length > 0
        || (await embeddings.count(input.modelId, input.dim, input.scopeIds)) > 0;
      return {
        hits: rows.map((row) => ({ chunkId: row.chunkId, documentId: row.documentId, similarity: similarityFromDistance(row.distance) })),
        ready,
        engine: 'native',
      };
    } catch {
      // A rejected native query must not remove semantic retrieval; the reference path below remains authoritative.
    }
  }
  const rows = await embeddings.load(input.modelId, input.dim, input.scopeIds);
  const hits = rows
    .map((row) => ({ chunkId: row.chunkId, documentId: row.documentId, similarity: cosine(input.query, row.vector) }))
    .filter((hit) => hit.similarity >= MIN_SIMILARITY)
    .sort((a, b) => b.similarity - a.similarity || a.chunkId - b.chunkId)
    .slice(0, VECTOR_LIMIT);
  return { hits, ready: rows.length > 0, engine: 'js' };
}

export async function retrieve(input: { query: string; documentIds: readonly number[]; questionVector?: Float32Array }): Promise<RetrievalResult> {
  const embeddingModel = await currentEmbeddingModel();
  const embeddingModelId = embeddingModel?.id;
  const match = keywordQuery(input.query);
  const keyword = match ? await chunks.keywordSearch(match, [...input.documentIds]) : [];
  let vectorReady = false;
  let vectorEngine: 'native' | 'js' = 'js';
  let vector: VectorHit[] = [];
  if (input.questionVector && embeddingModelId) {
    const entry = catalogEntry(embeddingModelId);
    if (entry?.embeddingDim) {
      const scored = await scoreVectors({
        modelId: embeddingModelId,
        dim: entry.embeddingDim,
        query: input.questionVector,
        scopeIds: input.documentIds,
      });
      vector = scored.hits;
      vectorReady = scored.ready;
      vectorEngine = scored.engine;
    }
  }
  const fused = fuse(keyword, vector, EVIDENCE_LIMIT);
  const documentIds = [...new Set(fused.map((hit) => hit.documentId))];
  const names = await documents.names(documentIds);
  const localOnly = await documents.localOnly([...names.keys()]);
  const bodies = new Map<number, string>();
  const bodyFor = async (documentId: number) => {
    const cached = bodies.get(documentId);
    if (cached !== undefined) return cached;
    const body = (await documents.body(documentId))?.body ?? '';
    bodies.set(documentId, body);
    return body;
  };
  const vectorScores = new Map(vector.map((hit) => [hit.chunkId, hit.similarity]));
  const evidence: Evidence[] = [];
  for (const hit of fused) {
    const chunk = keyword.find((row) => row.chunkId === hit.chunkId);
    const fallback = chunk ? undefined : await chunks.chunkText(hit.chunkId);
    const text = chunk?.text ?? fallback?.text;
    if (!text) continue;
    const baseLocator = chunk?.locator ?? fallback?.locator ?? 0;
    const body = await bodyFor(hit.documentId);
    const excerpt = chunkExcerpt(body, input.query, baseLocator, text, EXCERPT_LIMIT);
    const needle = excerptBody(excerpt.text);
    const exact = body.slice(excerpt.start, excerpt.start + needle.length) === needle;
    const located = body ? (exact ? excerpt.start : locateExcerpt(body, excerpt.text, Math.max(0, excerpt.start - 40))) : -1;
    const locator = located >= 0 ? located : excerpt.start;
    evidence.push({
      id: `S${evidence.length + 1}`,
      documentId: hit.documentId,
      documentName: names.get(hit.documentId) ?? 'Removed source',
      locator,
      end: located >= 0 ? located + needle.length : excerpt.end,
      revision: chunk?.revision ?? fallback?.revision,
      similarity: vectorScores.get(hit.chunkId),
      excerpt: excerpt.text,
    });
  }
  return { evidence, vectorReady, localOnly, vectorEngine };
}
