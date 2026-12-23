import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { workspace } from '@/database/workspace';
import { indexEmbeddings } from '@/rag/indexer';
import { chunkText, CHUNKER_VERSION } from '@/rag/chunker';
import { notifyIndexingFinished } from '@/features/notifications/local';
import { ocrDocumentName } from './naming';

export async function importOcrText(input: { fileName: string; text: string; localOnly: boolean }): Promise<number> {
  const text = input.text.trim();
  if (!text) throw new Error('There is no recognized text to import.');
  const bytes = new TextEncoder().encode(text);
  const hash = Array.from(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, new Uint8Array(bytes))),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
  const name = ocrDocumentName(input.fileName);
  const chunks = chunkText(text);
  const documentId = await workspace.importDocument({
    name,
    text,
    bytes,
    hash,
    mime: 'text/plain',
    localOnly: input.localOnly,
    chunks,
    chunker: CHUNKER_VERSION,
  });
  if (!documentId) return 0;
  void (async () => {
    try {
      await indexEmbeddings({ documentId });
    } catch {
      return;
    }
    await notifyIndexingFinished(name);
  })();
  return documentId;
}
