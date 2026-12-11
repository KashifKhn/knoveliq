import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { workspace } from '@/database/workspace';
import { catalogEntry } from '@/models/catalog';
import { pickEmbeddingModel } from '@/rag/retrieval';
import { reindexEmbeddings } from '@/rag/indexer';

export type EmbeddingRebuildState =
  | { status: 'idle' }
  | { status: 'running'; done: number; total: number }
  | { status: 'done'; embedded: number }
  | { status: 'error'; message: string };

export function useEmbeddingRebuild() {
  const [state, setState] = useState<EmbeddingRebuildState>({ status: 'idle' });
  const [embeddingModel, setEmbeddingModel] = useState<{ id: string; name: string } | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    const installed = await workspace.models.list().catch(() => []);
    const embedding = pickEmbeddingModel(installed);
    setEmbeddingModel(embedding ? { id: embedding.id, name: catalogEntry(embedding.id)?.name ?? embedding.id } : null);
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); return () => undefined; }, [refresh]));

  useEffect(() => () => { controllerRef.current?.abort(); }, []);

  const start = useCallback(async () => {
    if (controllerRef.current) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ status: 'running', done: 0, total: 0 });
    try {
      const result = await reindexEmbeddings({
        signal: controller.signal,
        onProgress: (progress) => setState({ status: 'running', done: progress.done, total: progress.total }),
      });
      setState({ status: 'done', embedded: result.embedded });
    } catch (error) {
      if (controller.signal.aborted) setState({ status: 'idle' });
      else setState({ status: 'error', message: error instanceof Error ? error.message : 'Could not rebuild search embeddings.' });
    } finally {
      controllerRef.current = null;
    }
  }, []);

  const cancel = useCallback(() => { controllerRef.current?.abort(); }, []);

  return { state, embeddingModel, start, cancel };
}
