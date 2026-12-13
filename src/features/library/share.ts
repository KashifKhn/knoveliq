import { File } from 'expo-file-system';
import { workspace } from '@/database/workspace';
import { chunkText, CHUNKER_VERSION } from '@/rag/chunker';
import { indexEmbeddings } from '@/rag/indexer';
import { currentEmbeddingModel } from '@/rag/search';
import { readDocument } from './picker';

export type SharedFile = { path: string; fileName: string; mimeType: string; size: number | null };

export async function importSharedFile(file: SharedFile): Promise<'imported' | 'duplicate'> {
  try {
    const picked = await readDocument({
      uri: file.path,
      name: file.fileName,
      size: file.size ?? undefined,
      mimeType: file.mimeType,
    });
    const chunks = chunkText(picked.text);
    const documentId = await workspace.importDocument({ ...picked, localOnly: false, chunks, chunker: CHUNKER_VERSION });
    if (!documentId) return 'duplicate';
    void currentEmbeddingModel()
      .then((model) => model ? indexEmbeddings({ documentId }) : undefined)
      .catch(() => undefined);
    return 'imported';
  } finally {
    discardSharedCopy(file.path);
  }
}

function discardSharedCopy(path: string) {
  try {
    const shared = new File(path);
    if (shared.exists) shared.delete();
  } catch {
    // A leftover cache copy must not block the import or surface as an error.
  }
}
