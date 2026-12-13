export const MIN_SIMILARITY = 0.32;
export const VECTOR_LIMIT = 12;
export const MAX_COSINE_DISTANCE = 1 - MIN_SIMILARITY;

export function similarityFromDistance(distance: number): number {
  return 1 - distance;
}

export function nativeVectorSearchQuery(scopeIds: readonly number[]): string {
  const scope = scopeIds.length === 0 ? '' : ` AND c.document_id IN (${scopeIds.map(() => '?').join(', ')})`;
  return `SELECT chunkId, documentId, distance FROM (
    SELECT e.chunk_id AS chunkId, c.document_id AS documentId,
      vec_distance_cosine(e.vector, ?) AS distance
    FROM embeddings e
    JOIN chunks c ON c.id = e.chunk_id
    WHERE e.model_id = ? AND e.dim = ?${scope}
  ) WHERE distance <= ? ORDER BY distance ASC, chunkId ASC LIMIT ?`;
}
