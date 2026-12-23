import { acquireGate, releaseGate } from '@/resources/gate';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';
import { workspace } from '@/database/workspace';
import { catalogEntry } from '@/models/catalog';
import { embeddingEngine } from '@/engines/llm';
import { chunkText, CHUNKER_VERSION, type Chunk } from './chunker';
import { currentEmbeddingModel } from './search';

const BATCH = 8;

export type IndexProgress = { done: number; total: number };

export type IndexOutcome = { keywordReady: boolean; embedded: number };

let indexSequence = 0;

export async function prepareKeywordIndex(documentId: number): Promise<number> {
  beginHeavyWork();
  try {
    const row = await workspace.documents.body(documentId);
    if (!row) throw new Error('Document not found.');
    const list: Chunk[] = chunkText(row.body);
    await workspace.chunks.replace(documentId, list, CHUNKER_VERSION, row.revision);
    return list.length;
  } finally {
    endHeavyWork();
  }
}

export async function reconcileChunkVersions(): Promise<number> {
  const ids = await workspace.chunks.staleDocuments(CHUNKER_VERSION);
  if (ids.length === 0) return 0;
  const owner = `rechunk:${++indexSequence}`;
  beginHeavyWork();
  try {
    await acquireGate(owner);
    let changed = 0;
    try {
      for (const entry of ids) {
        const row = await workspace.documents.body(entry.id);
        if (!row) continue;
        const list = chunkText(row.body);
        if (list.length === 0) continue;
        await workspace.chunks.replace(entry.id, list, CHUNKER_VERSION, row.revision);
        changed += 1;
      }
    } finally {
      releaseGate(owner);
    }
    if (changed > 0) void reindexEmbeddings({}).catch(() => undefined);
    return changed;
  } finally {
    endHeavyWork();
  }
}

export async function indexEmbeddings(input: { documentId: number; signal?: AbortSignal; onProgress?: (progress: IndexProgress) => void }): Promise<IndexOutcome> {
  const owner = `index:${input.documentId}:${++indexSequence}`;
  const model = await currentEmbeddingModel();
  const total = await workspace.chunks.count(input.documentId);
  if (!model || total === 0) return { keywordReady: total > 0, embedded: 0 };
  const entry = catalogEntry(model.id);
  if (!entry?.embeddingDim) return { keywordReady: total > 0, embedded: 0 };
  beginHeavyWork();
  try {
    await acquireGate(owner, input.signal);
    try {
      await embeddingEngine.ensureLoaded({ id: model.id, path: model.path, context: entry.context });
      const rows = await workspace.chunks.documentChunks(input.documentId);
      let done = 0;
      for (let start = 0; start < rows.length; start += BATCH) {
        if (input.signal?.aborted) throw new Error('Indexing was canceled.');
        const batch = rows.slice(start, start + BATCH);
        const vectors = await embeddingEngine.embed(batch.map((row) => row.text));
        for (let index = 0; index < batch.length; index++) {
          const vector = vectors[index];
          const row = batch[index];
          if (vector && row) await workspace.embeddings.upsert(row.chunkId, model.id, entry.embeddingDim, vector);
        }
        done += batch.length;
        input.onProgress?.({ done, total: rows.length });
      }
      return { keywordReady: true, embedded: done };
    } finally {
      await embeddingEngine.unload().catch(() => undefined);
      releaseGate(owner);
    }
  } finally {
    endHeavyWork();
  }
}

export async function reindexEmbeddings(input: { signal?: AbortSignal; onProgress?: (progress: IndexProgress) => void } = {}): Promise<IndexOutcome> {
  const model = await currentEmbeddingModel();
  if (!model) return { keywordReady: true, embedded: 0 };
  const entry = catalogEntry(model.id);
  if (!entry?.embeddingDim) return { keywordReady: true, embedded: 0 };
  const rows = await workspace.chunks.missingEmbeddings(model.id, entry.embeddingDim);
  if (rows.length === 0) return { keywordReady: true, embedded: 0 };
  const owner = `reindex:${model.id}:${++indexSequence}`;
  beginHeavyWork();
  try {
    await acquireGate(owner, input.signal);
    try {
      await embeddingEngine.ensureLoaded({ id: model.id, path: model.path, context: entry.context });
      let done = 0;
      for (let start = 0; start < rows.length; start += BATCH) {
        if (input.signal?.aborted) throw new Error('Indexing was canceled.');
        const batch = rows.slice(start, start + BATCH);
        const vectors = await embeddingEngine.embed(batch.map((row) => row.text));
        for (let index = 0; index < batch.length; index++) {
          const vector = vectors[index];
          const row = batch[index];
          if (vector && row) await workspace.embeddings.upsert(row.chunkId, model.id, entry.embeddingDim, vector);
        }
        done += batch.length;
        input.onProgress?.({ done, total: rows.length });
      }
      return { keywordReady: true, embedded: done };
    } finally {
      await embeddingEngine.unload().catch(() => undefined);
      releaseGate(owner);
    }
  } finally {
    endHeavyWork();
  }
}
