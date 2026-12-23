import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { workspace, type CollectionRow, type DocumentRow, type DocumentStatus } from '@/database/workspace';
import { pickDocuments, type PickedDocument, type PickedResult } from './picker';
import { takePendingShare } from './share';
import { formatCount } from '@/format';
import { WorkspaceError } from './text';
import { prepareKeywordIndex, indexEmbeddings } from '@/rag/indexer';
import { currentEmbeddingModel } from '@/rag/search';
import { chunkText, CHUNKER_VERSION } from '@/rag/chunker';
import { notifyIndexingFinished } from '@/features/notifications/local';

type ImportState = { busy: boolean; message?: string; error?: boolean };
type ImportStatus = 'ready' | 'importing' | 'imported' | 'duplicate' | 'failed';
export type ImportItem = {
  key: string;
  name: string;
  document?: PickedDocument;
  error?: string;
  status: ImportStatus;
  passages?: number;
  resultId?: number;
  replaces?: number;
};

function toImportItem(result: PickedResult, index: number, names: ReadonlyMap<string, { revision: number }>): ImportItem {
  return {
    key: `${Date.now()}-${index}`,
    name: result.name,
    document: result.document,
    error: result.error,
    status: result.document ? 'ready' : 'failed',
    passages: result.document ? chunkText(result.document.text).length : undefined,
    replaces: result.document ? names.get(result.document.name)?.revision : undefined,
  };
}

export function useLibrary(query: string) {
  const [searchResults, setSearchResults] = useState<DocumentRow[] | null>(null);
  const [documents, setDocuments] = useState<DocumentStatus[] | null>(null);
  const [collections, setCollections] = useState<CollectionRow[] | null>(null);
  const [error, setError] = useState(false);
  const [importState, setImportState] = useState<ImportState>({ busy: false });
  const [pending, setPending] = useState<ImportItem[] | null>(null);
  const [indexing, setIndexing] = useState<{ id: number; done: number; total: number } | null>(null);
  const importing = useRef(false);
  const indexingRef = useRef<AbortController | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    const timer = setTimeout(() => {
      if (!query.trim()) {
        setSearchResults(null);
        return;
      }
      void workspace.list(query).then((rows) => {
        if (active) setSearchResults(rows);
      }).catch(() => {
        if (active) setError(true);
      });
    }, query ? 180 : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [query]));

  useFocusEffect(useCallback(() => {
    const shared = takePendingShare();
    if (!shared) return;
    let active = true;
    void workspace.documents.nameIndex().catch(() => new Map()).then((names) => {
      if (active) setPending([toImportItem(shared, 0, names)]);
    });
    return () => { active = false; };
  }, []));

  useFocusEffect(useCallback(() => {
    let active = true;
    void (async () => {
      try {
        const embeddingModel = (await currentEmbeddingModel())?.id;
        const rows = await workspace.documents.listWithStatus(embeddingModel ?? '');
        if (active) { setDocuments(rows); setError(false); }
      } catch {
        if (active) setError(true);
      }
    })();
    void workspace.collections.list().then((rows) => {
      if (active) setCollections(rows);
    }).catch(() => {
      if (active) setCollections([]);
    });
    return () => { active = false; };
  }, []));

  async function reload() {
    try {
      const embeddingModel = (await currentEmbeddingModel())?.id;
      setDocuments(await workspace.documents.listWithStatus(embeddingModel ?? ''));
      setError(false);
    } catch {
      setError(true);
    }
    try {
      setCollections(await workspace.collections.list());
    } catch {
      setCollections([]);
    }
  }

  async function pickForReview() {
    if (importing.current) return;
    importing.current = true;
    setImportState({ busy: true });
    try {
      const results = await pickDocuments();
      if (!results) { setImportState({ busy: false }); return; }
      const names = await workspace.documents.nameIndex().catch(() => new Map<string, { revision: number }>());
      const items: ImportItem[] = results.map((result, index) => toImportItem(result, index, names));
      setPending(items.length > 0 ? items : null);
      setImportState({ busy: false });
    } catch (error) {
      setImportState({ busy: false, error: true, message: error instanceof WorkspaceError ? error.message : 'Could not read these files. Check available storage and try again.' });
    } finally {
      importing.current = false;
    }
  }

  function updatePending(key: string, patch: Partial<ImportItem>) {
    setPending((current) => current ? current.map((item) => (item.key === key ? { ...item, ...patch } : item)) : current);
  }

  function removePending(key: string) {
    if (importing.current) return;
    setPending((current) => {
      const next = (current ?? []).filter((item) => item.key !== key);
      return next.length > 0 ? next : null;
    });
  }

  function cancelImport() {
    if (importing.current) return;
    setPending(null);
  }

  async function confirmImport(localOnly: boolean, collectionId?: number) {
    const items = (pending ?? []).filter((item) => item.document && item.status === 'ready');
    if (items.length === 0 || importing.current) return;
    importing.current = true;
    setImportState({ busy: true, message: `Importing ${formatCount(items.length, 'file')}…` });
    let imported = 0;
    let duplicates = 0;
    let failed = 0;
    const importedIds: number[] = [];
    const importedNames: string[] = [];
    try {
      for (const item of items) {
        if (!item.document) continue;
        updatePending(item.key, { status: 'importing' });
        try {
          const chunks = chunkText(item.document.text);
          const documentId = await workspace.importDocument({ ...item.document, localOnly, chunks, chunker: CHUNKER_VERSION, collectionId });
          if (!documentId) {
            duplicates += 1;
            updatePending(item.key, { status: 'duplicate' });
            continue;
          }
          importedIds.push(documentId);
          importedNames.push(item.name);
          imported += 1;
          updatePending(item.key, { status: 'imported', resultId: documentId, passages: chunks.length });
        } catch (error) {
          failed += 1;
          updatePending(item.key, { status: 'failed', error: error instanceof WorkspaceError ? error.message : 'Could not import this file.' });
        }
      }
      await reload();
      const parts = [`Imported ${formatCount(imported, 'file')}`];
      if (duplicates > 0) parts.push(`skipped ${formatCount(duplicates, 'duplicate')}`);
      if (failed > 0) parts.push(`${failed} failed`);
      setImportState({ busy: false, error: failed > 0, message: parts.join(' · ') });
      if (imported > 0) {
        const label = imported === 1 ? importedNames[0] ?? 'File' : `${imported} documents`;
        if (await currentEmbeddingModel()) {
          void (async () => {
            let indexed = true;
            for (const id of importedIds) indexed = (await runEmbedding(id)) && indexed;
            if (indexed) void notifyIndexingFinished(label);
          })();
        } else {
          void notifyIndexingFinished(label);
        }
      }
    } finally {
      importing.current = false;
    }
  }

  async function runEmbedding(documentId: number): Promise<boolean> {
    if (documentId <= 0 || indexingRef.current) return false;
    const controller = new AbortController();
    indexingRef.current = controller;
    try {
      await indexEmbeddings({ documentId, signal: controller.signal, onProgress: (progress) => setIndexing({ id: documentId, ...progress }) });
      return true;
    } catch {
      setIndexing(null);
      return false;
    } finally {
      indexingRef.current = null;
      setIndexing(null);
      await reload();
    }
  }

  function cancelIndexing() {
    indexingRef.current?.abort();
  }

  async function reindex(documentId: number) {
    if (indexingRef.current) {
      setImportState({ error: true, busy: false, message: 'Another document is still indexing. Try reindexing again when it finishes.' });
      return;
    }
    try {
      await prepareKeywordIndex(documentId);
      const document = await workspace.documents.open(documentId).catch(() => null);
      const indexed = await runEmbedding(documentId);
      if (!indexed) {
        setImportState({ error: true, busy: false, message: 'Keyword index rebuilt, but semantic embeddings were not completed. Rebuild search embeddings from Storage.' });
        return;
      }
      if (document) void notifyIndexingFinished(document.name);
    } catch (error) {
      setImportState({ error: true, busy: false, message: error instanceof Error ? error.message : 'Reindexing failed.' });
    }
  }

  async function remove(documentId: number) {
    await workspace.documents.delete(documentId).catch(() => undefined);
    await reload();
  }

  async function toggleLocalOnly(documentId: number, localOnly: boolean) {
    await workspace.documents.setLocalOnly(documentId, localOnly).catch(() => undefined);
    await reload();
  }

  async function createCollection(name: string, localOnly = false) {
    const trimmed = name.trim();
    if (trimmed) await workspace.collections.create(trimmed.slice(0, 80), localOnly).catch(() => undefined);
    await reload();
  }

  async function deleteCollection(id: number) {
    await workspace.collections.delete(id).catch(() => undefined);
    await reload();
  }

  return {
    searchResults,
    documents,
    collections,
    error,
    refresh: reload,
    pending,
    pickForReview,
    confirmImport,
    cancelImport,
    removePending,
    importState,
    indexing,
    cancelIndexing,
    reindex,
    remove,
    toggleLocalOnly,
    createCollection,
    deleteCollection,
  };
}
