import { File } from 'expo-file-system';
import { workspace } from '@/database/workspace';
import { modelCatalog, type CatalogEntry } from '@/models/catalog';
import { installedFile } from '@/models/downloader';
import { artifactMatches, metadataMatches } from '@/models/verify';

function discard(entry: CatalogEntry): void {
  const file = installedFile(entry);
  try {
    if (file.exists) file.delete();
  } catch {
    return;
  }
}

function discardPath(path: string): void {
  try {
    const file = new File(path);
    if (file.exists) file.delete();
  } catch {
    return;
  }
}

export async function reconcileModels(): Promise<void> {
  const installed = await workspace.models.list();
  const known = new Set(modelCatalog.map((entry) => entry.id));
  for (const entry of modelCatalog) {
    const file = installedFile(entry);
    const row = installed.find((item) => item.id === entry.id);
    if (!artifactMatches({ exists: file.exists, size: file.size ?? undefined }, entry.size)) {
      discard(entry);
      if (row) await workspace.models.remove(entry.id).catch(() => undefined);
      continue;
    }
    if (metadataMatches(row, entry) && row?.purpose === entry.purpose) continue;
    const digest = await file.digest('SHA-256').catch(() => undefined);
    if (digest !== entry.sha256) {
      discard(entry);
      if (row) await workspace.models.remove(entry.id).catch(() => undefined);
      continue;
    }
    await workspace.models.install({
      id: entry.id,
      purpose: entry.purpose,
      path: file.uri,
      sha256: entry.sha256,
      size: entry.size,
      installedAt: Date.now(),
    }).catch(() => undefined);
  }
  for (const row of installed) {
    if (!known.has(row.id)) {
      discardPath(row.path);
      await workspace.models.remove(row.id).catch(() => undefined);
    }
  }
}
