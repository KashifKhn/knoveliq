export type KeywordHit = { chunkId: number; documentId: number };
export type VectorHit = { chunkId: number; documentId: number; similarity: number };
export type ScoredChunk = { chunkId: number; documentId: number; score: number };

const RRF_K = 60;

export function fuse(keyword: readonly KeywordHit[], vector: readonly VectorHit[], limit: number): ScoredChunk[] {
  const scores = new Map<number, ScoredChunk>();
  const add = (chunkId: number, documentId: number, weight: number) => {
    const current = scores.get(chunkId);
    if (current) current.score += weight;
    else scores.set(chunkId, { chunkId, documentId, score: weight });
  };
  keyword.forEach((hit, index) => add(hit.chunkId, hit.documentId, 1 / (RRF_K + index + 1)));
  vector.forEach((hit, index) => add(hit.chunkId, hit.documentId, 1 / (RRF_K + index + 1)));
  return [...scores.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

export function cosine(a: Float32Array, b: Float32Array): number {
  if (a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    normA += a[i]! * a[i]!;
    normB += b[i]! * b[i]!;
  }
  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  return denominator === 0 ? 0 : dot / denominator;
}

export function normalize(vector: Float32Array): Float32Array {
  let sum = 0;
  for (const value of vector) sum += value * value;
  const norm = Math.sqrt(sum);
  if (norm === 0) return vector;
  const result = new Float32Array(vector.length);
  for (let i = 0; i < vector.length; i++) result[i] = vector[i]! / norm;
  return result;
}

export function scopeClause(ids: readonly number[]): string {
  return ids.length === 0 ? '0' : `c.document_id IN (${ids.map(() => '?').join(', ')})`;
}

export function pickEmbeddingModel<T extends { id: string; purpose: string; installedAt: number }>(installed: readonly T[]): T | undefined {
  return installed
    .filter((row) => row.purpose === 'embedding')
    .sort((a, b) => b.installedAt - a.installedAt || a.id.localeCompare(b.id))[0];
}
