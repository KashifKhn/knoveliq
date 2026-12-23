import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { workspace } from '@/database/workspace';
import { modelCatalog, type CatalogEntry } from '@/models/catalog';
import { installedFile, isInstalled, removeModel, type DownloadPhase } from '@/models/downloader';
import {
  cancelDownload,
  getDownloadSnapshot,
  pauseDownload,
  startDownload,
  subscribeDownloads,
} from '@/models/download-manager';
import { useWorkspace } from '@/features/workspace/state';

export type ModelView = {
  entry: CatalogEntry;
  installed: boolean;
  phase: DownloadPhase;
};

type ModelRow = { entry: CatalogEntry; installed: boolean };

export function useModels() {
  const { state, setGenerationModel } = useWorkspace();
  const [rows, setRows] = useState<ModelRow[]>(() => modelCatalog.map((entry) => ({ entry, installed: false })));
  const [localError, setLocalError] = useState<string | null>(null);
  const snapshot = useSyncExternalStore(subscribeDownloads, getDownloadSnapshot);

  useFocusEffect(useCallback(() => {
    let active = true;
    void (async () => {
      try {
        const installed = await workspace.models.list();
        const checks = await Promise.all(modelCatalog.map(async (entry) => ({
          entry,
          installed: installed.some((row) => row.id === entry.id) && await isInstalled(entry),
        })));
        if (active) {
          setRows(checks);
          setLocalError(null);
        }
      } catch {
        if (active) setLocalError('Could not read your installed models.');
      }
    })();
    return () => { active = false; };
  }, []));

  useEffect(() => {
    setRows((current) => {
      let changed = false;
      const next = current.map((row) => {
        const installed = installedFile(row.entry).exists && snapshot.phases[row.entry.id]?.status !== 'downloading';
        if (installed !== row.installed) {
          changed = true;
          return { ...row, installed };
        }
        return row;
      });
      return changed ? next : current;
    });
  }, [snapshot]);

  const error = localError ?? Object.values(snapshot.errors)[0] ?? null;
  const models: ModelView[] = rows.map((row) => ({
    ...row,
    phase: snapshot.phases[row.entry.id] ?? { status: 'idle' },
  }));

  function download(entry: CatalogEntry) {
    setLocalError(null);
    return startDownload(entry);
  }

  function pause(entry: CatalogEntry) {
    return pauseDownload(entry);
  }

  function cancel(entry: CatalogEntry) {
    return cancelDownload(entry);
  }

  async function remove(entry: CatalogEntry) {
    try {
      await cancelDownload(entry);
      await removeModel(entry.id);
      if (state.status === 'ready' && state.generationModel === entry.id) await setGenerationModel(undefined);
      setRows((current) => current.map((row) => (row.entry.id === entry.id ? { ...row, installed: false } : row)));
    } catch {
      setLocalError('The model could not be removed.');
    }
  }

  async function chooseDefault(entry: CatalogEntry) {
    await setGenerationModel(entry.id);
  }

  return { models, error, download, pause, cancel, remove, chooseDefault, activeGeneration: state.status === 'ready' ? state.generationModel : undefined };
}
