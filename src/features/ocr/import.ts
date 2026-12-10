import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { workspace } from '@/database/workspace';
import { indexEmbeddings, prepareKeywordIndex } from '@/rag/indexer';
import { notifyIndexingFinished } from '@/features/notifications/local';
import { ocrDocumentName } from './naming';

export async function importOcrText(input: { fileName: string; text: string; localOnly: boolean }): Promise<number> {
  const text = input.text.trim();
  if (!text) throw new Error('There is no recognized text to import.');
  const bytes = new TextEncoder().encode(text);
  const hash = Array.from(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, new Uint8Array(bytes))),
    (byte) => byte.toString(16).padStart(2, '0')).join('');
  const name = ocrDocumentName(input.fileName);
  const documentId = await workspace.importDocument({
    name,
    text,
    bytes,
    hash,
    mime: 'text/plain',
    localOnly: input.localOnly,
  });
  if (!documentId) return 0;
  await prepareKeywordIndex(documentId);
  void notifyIndexingFinished(name);
  void indexEmbeddings({ documentId }).catch(() => undefined);
  return documentId;
}
