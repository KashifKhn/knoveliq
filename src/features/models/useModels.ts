import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { workspace } from '@/database/workspace';
import { modelCatalog, type CatalogEntry } from '@/models/catalog';
import { downloadModel, installedFile, isInstalled, modelsDiskBytes, removeModel, type DownloadPhase } from '@/models/downloader';
import { reindexEmbeddings } from '@/rag/indexer';
import { useWorkspace } from '@/features/workspace/state';
import { notifyModelDownloaded, notifyStorageThreshold } from '@/features/notifications/local';

export type ModelView = {
  entry: CatalogEntry;
  installed: boolean;
  phase: DownloadPhase;
};

export function useModels() {
  const { state, setGenerationModel } = useWorkspace();
  const [models, setModels] = useState<ModelView[]>(() => modelCatalog.map((entry) => ({ entry, installed: false, phase: { status: 'idle' } })));
  const [error, setError] = useState<string | null>(null);
  const controllers = useRef(new Map<string, AbortController>());

  useFocusEffect(useCallback(() => {
    let active = true;
    void refresh();
    return () => { active = false; };
    async function refresh() {
      try {
        const installed = await workspace.models.list();
        const checks = await Promise.all(modelCatalog.map(async (entry) => ({
          entry,
          installed: installed.some((row) => row.id === entry.id) && await isInstalled(entry),
          phase: { status: 'idle' } as DownloadPhase,
        })));
        if (active) setModels(checks);
      } catch {
        if (active) setError('Could not read your installed models.');
      }
    }
  }, []));

  async function download(entry: CatalogEntry) {
    if (controllers.current.has(entry.id)) return;
    setError(null);
    const controller = new AbortController();
    const beforeBytes = await modelsDiskBytes().catch(() => 0);
    controllers.current.set(entry.id, controller);
    const update = (phase: DownloadPhase) => setModels((current) => current.map((view) => (
      view.entry.id === entry.id ? { ...view, phase } : view)));
    try {
      await downloadModel({ entry, signal: controller.signal, onPhase: update });
      const installed = installedFile(entry).exists;
      setModels((current) => current.map((view) => (
        view.entry.id === entry.id ? { ...view, installed } : view)));
      if (installed) {
        const afterBytes = await modelsDiskBytes().catch(() => beforeBytes);
        void notifyModelDownloaded(entry.name);
        void notifyStorageThreshold({ beforeBytes, afterBytes });
        if (entry.purpose === 'embedding') void reindexEmbeddings({}).catch(() => undefined);
      }
    } catch (error) {
      setError(error instanceof Error ? error.message : 'The download failed.');
    } finally {
      controllers.current.delete(entry.id);
    }
  }

  function cancel(entry: CatalogEntry) {
    controllers.current.get(entry.id)?.abort();
    controllers.current.delete(entry.id);
    setModels((current) => current.map((view) => (
      view.entry.id === entry.id ? { ...view, phase: { status: 'idle' } } : view)));
  }

  async function remove(entry: CatalogEntry) {
    try {
      await removeModel(entry.id);
      if (state.status === 'ready' && state.generationModel === entry.id) await setGenerationModel(undefined);
      setModels((current) => current.map((view) => (
        view.entry.id === entry.id ? { ...view, installed: false } : view)));
    } catch {
      setError('The model could not be removed.');
    }
  }

  async function chooseDefault(entry: CatalogEntry) {
    await setGenerationModel(entry.id);
  }

  return { models, error, download, cancel, remove, chooseDefault, activeGeneration: state.status === 'ready' ? state.generationModel : undefined };
}
