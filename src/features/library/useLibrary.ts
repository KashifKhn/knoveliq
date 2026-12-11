import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { workspace, type CollectionRow, type DocumentRow, type DocumentStatus } from '@/database/workspace';
import { pickDocument, type PickedDocument } from './picker';
import { isPdf } from './formats';
import { WorkspaceError } from './text';
import { prepareKeywordIndex, indexEmbeddings } from '@/rag/indexer';
import { currentEmbeddingModel } from '@/rag/search';
import { chunkText } from '@/rag/chunker';
import { notifyIndexingFinished } from '@/features/notifications/local';

type ImportState = { busy: boolean; message?: string; error?: boolean };

export function useLibrary(query: string) {
  const [searchResults, setSearchResults] = useState<DocumentRow[] | null>(null);
  const [documents, setDocuments] = useState<DocumentStatus[] | null>(null);
  const [collections, setCollections] = useState<CollectionRow[] | null>(null);
  const [error, setError] = useState(false);
  const [importState, setImportState] = useState<ImportState>({ busy: false });
  const [pending, setPending] = useState<PickedDocument | null>(null);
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
      const picked = await pickDocument();
      if (!picked) { setImportState({ busy: false }); return; }
      setPending(picked);
      setImportState({ busy: false });
    } catch (error) {
      setImportState({ busy: false, error: true, message: error instanceof WorkspaceError ? error.message : 'Could not read this file. Check available storage and try again.' });
    } finally {
      importing.current = false;
    }
  }

  function cancelImport() {
    if (importing.current) return;
    setPending(null);
  }

  async function confirmImport(localOnly: boolean) {
    const picked = pending;
    if (!picked || importing.current) return;
    importing.current = true;
    setPending(null);
    setImportState({ busy: true });
    try {
      const documentId = await workspace.importDocument({ ...picked, localOnly });
      if (documentId) {
        const total = await prepareKeywordIndex(documentId);
        void notifyIndexingFinished(picked.name);
        const kind = isPdf(picked.mime) ? 'PDF' : 'Text';
        setImportState({ busy: false, message: total > 0 ? `${kind} imported and indexed.` : `${kind} imported.` });
        if (await currentEmbeddingModel()) void runEmbedding(documentId);
      } else {
        setImportState({ busy: false, message: 'This file is already in your library.' });
      }
      await reload();
    } catch (error) {
      setImportState({ busy: false, error: true, message: error instanceof WorkspaceError ? error.message : 'Could not import this file. Check available storage and try again.' });
    } finally {
      importing.current = false;
    }
  }

  async function runEmbedding(documentId: number) {
    if (documentId <= 0 || indexingRef.current) return;
    const controller = new AbortController();
    indexingRef.current = controller;
    try {
      await indexEmbeddings({ documentId, signal: controller.signal, onProgress: (progress) => setIndexing({ id: documentId, ...progress }) });
    } catch {
      setIndexing(null);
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
    try {
      await prepareKeywordIndex(documentId);
      const document = await workspace.documents.open(documentId).catch(() => null);
      if (document) void notifyIndexingFinished(document.name);
      await runEmbedding(documentId);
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
    importPreview: pending ? { passages: chunkText(pending.text).length } : null,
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
