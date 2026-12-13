import { useCallback, useEffect, useState } from 'react';
import { workspace, type DocumentHistory, type RevisionContent } from '@/database/workspace';
import { indexEmbeddings } from '@/rag/indexer';
import { chunkText, CHUNKER_VERSION } from '@/rag/chunker';
import { currentEmbeddingModel } from '@/rag/search';
import { diffRevisions, type RevisionDiff } from './revision-diff';

export type RevisionComparison = { revision: number; currentRevision: number; diff: RevisionDiff };

export function useDocumentRevisions(documentId: number) {
  const [history, setHistory] = useState<DocumentHistory | null | undefined>(undefined);
  const [comparison, setComparison] = useState<RevisionComparison | null>(null);
  const [view, setView] = useState<RevisionContent | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!Number.isSafeInteger(documentId) || documentId < 1) {
      setHistory(null);
      return;
    }
    try {
      setHistory(await workspace.documents.history(documentId));
      setError(false);
    } catch {
      setError(true);
    }
  }, [documentId]);

  useEffect(() => { void load(); }, [load]);

  const compare = useCallback(async (revision: number) => {
    try {
      const [before, current] = await Promise.all([
        workspace.documents.revisionContent(documentId, revision),
        workspace.documents.revisionContent(documentId),
      ]);
      if (!before || !current) return;
      setComparison({ revision, currentRevision: current.revision, diff: diffRevisions(before.body, current.body) });
      setError(false);
    } catch {
      setError(true);
    }
  }, [documentId]);

  const viewRevision = useCallback(async (revision: number) => {
    try {
      const content = await workspace.documents.revisionContent(documentId, revision);
      if (content) setView(content);
    } catch {
      setError(true);
    }
  }, [documentId]);

  const restore = useCallback(async (revision: number) => {
    setBusy(true);
    setError(false);
    setMessage(null);
    try {
      const content = await workspace.documents.revisionContent(documentId, revision);
      if (!content) throw new Error('Revision not found.');
      const next = await workspace.documents.restoreRevision(documentId, revision, chunkText(content.body), CHUNKER_VERSION);
      if (await currentEmbeddingModel()) void indexEmbeddings({ documentId }).catch(() => undefined);
      setComparison(null);
      await load();
      setMessage(`Version ${revision} restored as Version ${next}.`);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }, [documentId, load]);

  return {
    history,
    comparison,
    view,
    error,
    busy,
    message,
    load,
    compare,
    viewRevision,
    restore,
    closeView: () => setView(null),
  };
}
