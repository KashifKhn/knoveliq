import { File, Paths } from 'expo-file-system';

export function discardCachedFile(uri: string | undefined): void {
  if (!uri) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    return;
  }
}

export async function stageCachedFile(uri: string | undefined): Promise<string | undefined> {
  if (!uri) return uri;
  try {
    const source = new File(uri);
    if (!source.exists) return uri;
    const extension = source.extension || '';
    const target = new File(Paths.cache, `knoveliq-temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${extension}`);
    await source.move(target);
    return target.uri;
  } catch {
    return uri;
  }
}
