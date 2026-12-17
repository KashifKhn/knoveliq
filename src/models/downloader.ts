import { Directory, File, Paths } from 'expo-file-system';
import { catalogEntry, type CatalogEntry } from './catalog';
import { workspace } from '@/database/workspace';
import { WorkspaceError } from '@/database/open';
import { recordOutboundEvent } from '@/privacy/gateway';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';
import { llmEngine } from '@/engines/llm';
import { artifactMatches } from './verify';

export type DownloadPhase =
  | { status: 'idle' }
  | { status: 'downloading'; received: number; total: number }
  | { status: 'verifying' }
  | { status: 'error'; message: string };

const modelsDirectory = () => {
  const directory = new Directory(Paths.document, 'models');
  if (!directory.exists) directory.create({ idempotent: true });
  return directory;
};

const modelFile = (entry: CatalogEntry, partial: boolean) => new File(modelsDirectory(), `${entry.id}${partial ? '.part' : '.gguf'}`);

export function installedFile(entry: CatalogEntry): File {
  return modelFile(entry, false);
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

export async function downloadModel(input: { entry: CatalogEntry; signal: AbortSignal; onPhase: (phase: DownloadPhase) => void }): Promise<void> {
  const { entry, signal, onPhase } = input;
  const partial = modelFile(entry, true);
  const final = modelFile(entry, false);
  if (final.exists) {
    const valid = artifactMatches({ exists: true, size: final.size ?? undefined }, entry.size)
      && await final.digest('SHA-256').then((digest) => digest === entry.sha256).catch(() => false);
    if (valid) {
      await installVerified(entry, final);
      return;
    }
    tryDelete(final);
  }
  tryDelete(partial);
  onPhase({ status: 'downloading', received: 0, total: entry.size });
  beginHeavyWork();
  let outcome: 'sent' | 'failed' | null = null;
  try {
    const task = File.createDownloadTask(entry.url, partial, {
      onProgress: ({ bytesWritten, totalBytes }) => onPhase({ status: 'downloading', received: bytesWritten, total: totalBytes > 0 ? totalBytes : entry.size }),
      signal,
    });
    const file = await task.downloadAsync();
    if (!file) throw new WorkspaceError('The download was canceled.');
    onPhase({ status: 'verifying' });
    const digest = await partial.digest('SHA-256');
    if (digest !== entry.sha256) {
      tryDelete(partial);
      throw new WorkspaceError('The downloaded file did not match its trusted checksum and was deleted.');
    }
    if (partial.size !== undefined && partial.size !== entry.size) {
      tryDelete(partial);
      throw new WorkspaceError('The downloaded file has an unexpected size and was deleted.');
    }
    await partial.move(final, { overwrite: true });
    await installVerified(entry, final);
    outcome = 'sent';
  } catch (error) {
    tryDelete(partial);
    if (signal.aborted) {
      throw new WorkspaceError('The download was canceled.');
    }
    outcome = 'failed';
    if (error instanceof WorkspaceError) throw error;
    throw new WorkspaceError('The download failed. Check your connection and try again.');
  } finally {
    if (outcome) {
      recordOutboundEvent({ destination: entry.url, providerLabel: 'Model download', model: entry.id, digest: entry.sha256, outcome });
    }
    onPhase({ status: 'idle' });
    endHeavyWork();
  }
}

export async function removeModel(id: string): Promise<void> {
  await llmEngine.unloadGeneration().catch(() => undefined);
  const entry = catalogEntry(id);
  if (entry) tryDelete(modelFile(entry, false));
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
