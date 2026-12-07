import { Directory, File, Paths } from 'expo-file-system';
import { workspace } from '@/database/workspace';

function originalFile(documentId: number): File {
  return new File(Paths.cache, `knoveliq-original-${documentId}.pdf`);
}

export async function materializeOriginalPdf(documentId: number): Promise<string> {
  const row = await workspace.documents.original(documentId);
  if (!row) throw new Error('The original PDF is unavailable.');
  const file = originalFile(documentId);
  if (file.exists) file.delete();
  await file.write(row.original);
  return file.uri;
}

export function discardOriginalPdf(documentId: number): void {
  const file = originalFile(documentId);
  if (file.exists) file.delete();
}

export function discardStaleOriginals(): void {
  try {
    for (const entry of new Directory(Paths.cache).list()) {
      if (entry instanceof File && entry.name.startsWith('knoveliq-original-')) entry.delete();
    }
  } catch {}
}
