import { Directory, DownloadTask, File, Paths, type DownloadPauseState } from 'expo-file-system';
import { catalogEntry, type CatalogEntry } from './catalog';
import { workspace } from '@/database/workspace';
import { WorkspaceError } from '@/database/open';
import { recordOutboundEvent } from '@/privacy/gateway';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';
import { embeddingEngine, llmEngine } from '@/engines/llm';
import { acquireGate, releaseGate } from '@/resources/gate';
import { MODEL_DOWNLOADS_ALLOWED } from '@/pilot';
import { artifactMatches, pauseStateMatches } from './verify';

export type DownloadPhase =
  | { status: 'idle' }
  | { status: 'downloading'; received: number; total: number }
  | { status: 'verifying' }
  | { status: 'paused'; received: number }
  | { status: 'error'; message: string };

export type DownloadOutcome = { status: 'complete' } | { status: 'paused'; state: DownloadPauseState; received: number };

export type DownloadControl = { pause: () => Promise<void>; cancel: () => void };

let unloadSequence = 0;

const modelsDirectory = () => {
  const directory = new Directory(Paths.document, 'models');
  if (!directory.exists) directory.create({ idempotent: true });
  return directory;
};

const modelFile = (entry: CatalogEntry, partial: boolean) => new File(modelsDirectory(), `${entry.id}${partial ? '.part' : '.gguf'}`);

export function installedFile(entry: CatalogEntry): File {
  return modelFile(entry, false);
}

export function discardPartialDownload(entry: CatalogEntry): void {
  tryDelete(modelFile(entry, true));
}

export async function isInstalled(entry: CatalogEntry): Promise<boolean> {
  const file = modelFile(entry, false);
  return artifactMatches({ exists: file.exists, size: file.size ?? undefined }, entry.size);
}

async function installVerified(entry: CatalogEntry, file: File): Promise<void> {
  await workspace.models.install({
    id: entry.id,
    purpose: entry.purpose,
    path: file.uri,
    sha256: entry.sha256,
    size: entry.size,
    installedAt: Date.now(),
  });
}

function tryDelete(file: File) {
  try {
    if (file.exists) file.delete();
  } catch {
    return;
  }
}

export async function downloadModel(input: {
  entry: CatalogEntry;
  resumed?: DownloadPauseState;
  resumedReceived?: number;
  isCancelled?: () => boolean;
  onPhase: (phase: DownloadPhase) => void;
  register?: (control: DownloadControl) => void;
}): Promise<DownloadOutcome> {
  const { entry, onPhase } = input;
  if (!MODEL_DOWNLOADS_ALLOWED) {
    recordOutboundEvent({ destination: entry.url, providerLabel: 'Model download', model: entry.id, digest: entry.sha256, outcome: 'denied' });
    throw new WorkspaceError('Model downloads are disabled in this build.');
  }
  if (input.isCancelled?.()) throw new WorkspaceError('The download was canceled.');
  const partial = modelFile(entry, true);
  const final = modelFile(entry, false);
  if (final.exists) {
    const valid = artifactMatches({ exists: true, size: final.size ?? undefined }, entry.size)
      && await final.digest('SHA-256').then((digest) => digest === entry.sha256).catch(() => false);
    if (valid) {
      await installVerified(entry, final);
      return { status: 'complete' };
    }
    tryDelete(final);
  }

  let pauseState = input.resumed;
  if (pauseState && !pauseStateMatches(pauseState, {
    url: entry.url,
    fileUri: partial.uri,
    partialSize: partial.exists ? partial.size ?? undefined : undefined,
    received: input.resumedReceived,
  })) {
    pauseState = undefined;
  }
  let task: DownloadTask | undefined;
  let onProgress = ({ bytesWritten, totalBytes }: { bytesWritten: number; totalBytes: number }) => {
    onPhase({ status: 'downloading', received: bytesWritten, total: totalBytes > 0 ? totalBytes : entry.size });
  };
  if (pauseState && partial.exists) {
    try {
      task = DownloadTask.fromSavable(pauseState, { onProgress });
    } catch {
      task = undefined;
      pauseState = undefined;
    }
  }
  if (!task) {
    pauseState = undefined;
    tryDelete(partial);
    task = File.createDownloadTask(entry.url, partial, { onProgress });
  }

  let cancelRequested = false;
  const cancelled = () => cancelRequested || Boolean(input.isCancelled?.());
  input.register?.({
    pause: async () => {
      if (task?.state === 'active') await task.pauseAsync();
    },
    cancel: () => {
      cancelRequested = true;
      task?.cancel();
    },
  });

  onPhase({ status: 'downloading', received: pauseState ? input.resumedReceived ?? 0 : 0, total: entry.size });
  beginHeavyWork();
  let outcome: 'sent' | 'failed' | null = null;
  try {
    if (cancelled()) throw new WorkspaceError('The download was canceled.');
    const file = pauseState ? await task.resumeAsync() : await task.downloadAsync();
    if (cancelled()) throw new WorkspaceError('The download was canceled.');
    if (!file) {
      if (task.state === 'paused') {
        const received = partial.exists ? partial.size ?? input.resumedReceived ?? 0 : input.resumedReceived ?? 0;
        return { status: 'paused', state: task.savable(), received };
      }
      throw new WorkspaceError('The download was canceled.');
    }
    onPhase({ status: 'verifying' });
    const digest = await partial.digest('SHA-256');
    if (cancelled()) throw new WorkspaceError('The download was canceled.');
    if (digest !== entry.sha256) {
      tryDelete(partial);
      throw new WorkspaceError('The downloaded file did not match its trusted checksum and was deleted.');
    }
    if (partial.size !== undefined && partial.size !== entry.size) {
      tryDelete(partial);
      throw new WorkspaceError('The downloaded file has an unexpected size and was deleted.');
    }
    await partial.move(final, { overwrite: true });
    if (cancelled()) {
      tryDelete(final);
      throw new WorkspaceError('The download was canceled.');
    }
    await installVerified(entry, final);
    if (cancelled()) {
      tryDelete(final);
      await workspace.models.remove(entry.id).catch(() => undefined);
      throw new WorkspaceError('The download was canceled.');
    }
    outcome = 'sent';
    return { status: 'complete' };
  } catch (error) {
    tryDelete(partial);
    outcome = 'failed';
    if (cancelled() || (error instanceof Error && error.name === 'AbortError')) {
      throw new WorkspaceError('The download was canceled.');
    }
    if (error instanceof WorkspaceError) throw error;
    throw new WorkspaceError('The download failed. Check your connection and try again.');
  } finally {
    try { task.release(); } catch {}
    if (outcome) {
      recordOutboundEvent({ destination: entry.url, providerLabel: 'Model download', model: entry.id, digest: entry.sha256, outcome });
    }
    endHeavyWork();
  }
}

export async function removeModel(id: string): Promise<void> {
  await llmEngine.unloadGeneration().catch(() => undefined);
  const entry = catalogEntry(id);
  if (entry?.purpose === 'embedding') {
    const owner = `unload:embedding:${++unloadSequence}`;
    await acquireGate(owner);
    try {
      await embeddingEngine.unload().catch(() => undefined);
    } finally {
      releaseGate(owner);
    }
  }
  if (entry) {
    tryDelete(modelFile(entry, false));
    tryDelete(modelFile(entry, true));
  }
  await workspace.models.remove(id);
}

export async function modelsDiskBytes(): Promise<number> {
  const directory = new Directory(Paths.document, 'models');
  if (!directory.exists) return 0;
  let total = 0;
  for (const item of directory.list()) {
    if (item instanceof File) total += item.size ?? 0;
  }
  return total;
}
