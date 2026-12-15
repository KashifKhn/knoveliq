import { File } from 'expo-file-system';
import { readDocument, type PickedResult } from './picker';

export type SharedFile = { path: string; fileName: string; mimeType: string; size: number | null };

let pending: PickedResult | null = null;

export function takePendingShare(): PickedResult | null {
  const next = pending;
  pending = null;
  return next;
}

export async function queueSharedFile(file: SharedFile): Promise<PickedResult> {
  let result: PickedResult;
  try {
    const picked = await readDocument({
      uri: file.path,
      name: file.fileName,
      size: file.size ?? undefined,
      mimeType: file.mimeType,
    });
    result = { name: file.fileName, document: picked };
  } catch (error) {
    result = {
      name: file.fileName,
      error: error instanceof Error ? error.message : 'Could not read this shared file.',
    };
  } finally {
    discardSharedCopy(file.path);
  }
  pending = result;
  return result;
}

function discardSharedCopy(path: string) {
  try {
    const shared = new File(path);
    if (shared.exists) shared.delete();
  } catch {
    // A leftover cache copy must not block review or surface as an import error.
  }
}
