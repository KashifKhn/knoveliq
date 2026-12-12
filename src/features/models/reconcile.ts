import { workspace } from '@/database/workspace';
import { modelCatalog } from '@/models/catalog';
import { installedFile } from '@/models/downloader';

export async function reconcileModels(): Promise<void> {
  const installed = await workspace.models.list();
  const present = new Set<string>();
  for (const entry of modelCatalog) {
    const file = installedFile(entry);
    if (!file.exists || (file.size ?? 0) <= 0) continue;
    present.add(entry.id);
    if (installed.some((row) => row.id === entry.id)) continue;
    await workspace.models.install({
      id: entry.id,
      purpose: entry.purpose,
      path: file.uri,
      sha256: entry.sha256,
      size: file.size ?? entry.size,
      installedAt: Date.now(),
    }).catch(() => undefined);
  }
  for (const row of installed) {
    if (!present.has(row.id)) await workspace.models.remove(row.id).catch(() => undefined);
  }
}
