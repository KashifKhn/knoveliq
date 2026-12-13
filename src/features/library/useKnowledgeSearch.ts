import { useEffect, useState } from 'react';
import { embeddingEngine } from '@/engines/llm';
import { catalogEntry } from '@/models/catalog';
import { acquireGate, releaseGate } from '@/resources/gate';
import { currentEmbeddingModel, retrieve } from '@/rag/search';
import { keywordQuery } from './text';

export type KnowledgeMatch = {
  key: string;
  documentId: number;
  documentName: string;
  revision: number;
  locator: number;
  end?: number;
  excerpt: string;
};

export type KnowledgeSearchState = {
  status: 'idle' | 'searching' | 'ready' | 'error';
  engine: 'keyword' | 'hybrid';
  matches: KnowledgeMatch[];
};

const IDLE: KnowledgeSearchState = { status: 'idle', engine: 'keyword', matches: [] };

export function useKnowledgeSearch(query: string): KnowledgeSearchState {
  const [state, setState] = useState<KnowledgeSearchState>(IDLE);
  useEffect(() => {
    let active = true;
    const trimmed = query.trim();
    if (!trimmed || !keywordQuery(trimmed)) {
      setState(IDLE);
      return;
    }
    setState((current) => ({ ...current, status: 'searching' }));
    const timer = setTimeout(() => {
      void (async () => {
        let questionVector: Float32Array | undefined;
        const model = await currentEmbeddingModel().catch(() => undefined);
        const entry = model ? catalogEntry(model.id) : undefined;
        if (model && entry?.embeddingDim) {
          const owner = 'knowledge-search';
          try {
            await acquireGate(owner);
            try {
              await embeddingEngine.ensureLoaded({ id: model.id, path: model.path, context: entry.context });
              questionVector = (await embeddingEngine.embed([trimmed]))[0];
            } finally {
              releaseGate(owner);
            }
          } catch {
            questionVector = undefined;
          }
        }
        try {
          const result = await retrieve({ query: trimmed, documentIds: [], questionVector });
          if (!active) return;
          setState({
            status: 'ready',
            engine: model && result.vectorReady ? 'hybrid' : 'keyword',
            matches: result.evidence.map((entry) => ({
              key: `${entry.documentId}:${entry.locator}`,
              documentId: entry.documentId,
              documentName: entry.documentName,
              revision: entry.revision ?? 1,
              locator: entry.locator,
              end: entry.end,
              excerpt: entry.excerpt,
            })),
          });
        } catch {
          if (active) setState({ status: 'error', engine: 'keyword', matches: [] });
        }
      })();
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);
  return state;
}
