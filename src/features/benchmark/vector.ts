import { workspace } from '@/database/workspace';
import { database } from '@/database/open';
import { vectorEngineStatus } from '@/database/vectors';
import { catalogEntry } from '@/models/catalog';
import { pickEmbeddingModel, cosine } from '@/rag/retrieval';
import { retrieve } from '@/rag/search';
import { MAX_COSINE_DISTANCE, MIN_SIMILARITY, VECTOR_LIMIT, similarityFromDistance } from '@/rag/vector';

export type VectorEngineCheck = {
  engine: 'native' | 'unavailable';
  reason: 'no-embedding-model' | 'no-vectors' | 'not-bundled' | 'load-failed' | 'query-failed' | null;
  vectors: number;
  nativeCount: number | null;
  referenceCount: number | null;
  nativeMs: number | null;
  referenceMs: number | null;
  sameTop: boolean | null;
  sameOrder: boolean | null;
  sameScopeOrder: boolean | null;
  productionEngine: 'native' | 'js' | null;
  maxSimilarityDelta: number | null;
};

function unavailable(reason: NonNullable<VectorEngineCheck['reason']>, vectors = 0): VectorEngineCheck {
  return {
    engine: 'unavailable',
    reason,
    vectors,
    nativeCount: null,
    referenceCount: null,
    nativeMs: null,
    referenceMs: null,
    sameTop: null,
    sameOrder: null,
    sameScopeOrder: null,
    productionEngine: null,
    maxSimilarityDelta: null,
  };
}

function referenceTop(rows: readonly { chunkId: number; documentId: number; vector: Float32Array }[], query: Float32Array, scopeIds: readonly number[]) {
  return rows
    .filter((row) => scopeIds.length === 0 || scopeIds.includes(row.documentId))
    .map((row) => ({ chunkId: row.chunkId, similarity: cosine(query, row.vector) }))
    .filter((row) => row.similarity >= MIN_SIMILARITY)
    .sort((a, b) => b.similarity - a.similarity || a.chunkId - b.chunkId)
    .slice(0, VECTOR_LIMIT);
}

export async function checkVectorEngine(): Promise<VectorEngineCheck> {
  const installed = await workspace.models.list();
  const model = pickEmbeddingModel(installed);
  const entry = model ? catalogEntry(model.id) : undefined;
  if (!model || !entry?.embeddingDim) return unavailable('no-embedding-model');

  const loadStarted = Date.now();
  const rows = await workspace.embeddings.load(model.id, entry.embeddingDim, []);
  const first = rows[0];
  if (!first) return unavailable('no-vectors');

  const query = (rows[Math.min(1, rows.length - 1)] ?? first).vector;
  const scopeIds = [first.documentId];
  const reference = referenceTop(rows, query, []);
  const scopedReference = referenceTop(rows, query, scopeIds);
  const referenceMs = Date.now() - loadStarted;
  const referenceIds = reference.map((row) => row.chunkId);
  const scopedReferenceIds = scopedReference.map((row) => row.chunkId);

  const status = await vectorEngineStatus(await database());
  if (!status.ready) {
    let productionEngine: 'native' | 'js' | null = null;
    try {
      productionEngine = (await retrieve({ query: '', documentIds: scopeIds, questionVector: query })).vectorEngine;
    } catch {
      productionEngine = null;
    }
    return { ...unavailable(status.reason, rows.length), referenceCount: reference.length, referenceMs, productionEngine };
  }

  const nativeStarted = Date.now();
  try {
    const nativeRows = await workspace.embeddings.nativeSearch({
      modelId: model.id,
      dim: entry.embeddingDim,
      vector: query,
      scopeIds: [],
      maxDistance: MAX_COSINE_DISTANCE,
      limit: VECTOR_LIMIT,
    });
    const nativeMs = Date.now() - nativeStarted;
    const scopedRows = await workspace.embeddings.nativeSearch({
      modelId: model.id,
      dim: entry.embeddingDim,
      vector: query,
      scopeIds,
      maxDistance: MAX_COSINE_DISTANCE,
      limit: VECTOR_LIMIT,
    });
    const nativeIds = nativeRows.map((row) => row.chunkId);
    const scopedNativeIds = scopedRows.map((row) => row.chunkId);
    let productionEngine: 'native' | 'js' | null = null;
    try {
      productionEngine = (await retrieve({ query: '', documentIds: scopeIds, questionVector: query })).vectorEngine;
    } catch {
      productionEngine = null;
    }
    const deltas = nativeRows.map((row) => {
      const match = reference.find((candidate) => candidate.chunkId === row.chunkId);
      return match ? Math.abs(similarityFromDistance(row.distance) - match.similarity) : 1;
    });
    return {
      engine: 'native',
      reason: null,
      vectors: rows.length,
      nativeCount: nativeRows.length,
      referenceCount: reference.length,
      nativeMs,
      referenceMs,
      sameTop: nativeIds[0] === referenceIds[0],
      sameOrder: nativeIds.length === referenceIds.length && nativeIds.every((id, index) => id === referenceIds[index]),
      sameScopeOrder: scopedReferenceIds.length === 0
        ? null
        : scopedNativeIds.length === scopedReferenceIds.length && scopedNativeIds.every((id, index) => id === scopedReferenceIds[index]),
      productionEngine,
      maxSimilarityDelta: deltas.length > 0 ? Math.max(...deltas) : 0,
    };
  } catch {
    return { ...unavailable('query-failed', rows.length), referenceCount: reference.length, referenceMs };
  }
}
