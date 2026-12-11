import { digest, CryptoDigestAlgorithm } from 'expo-crypto';
import { getDocumentAsync } from 'expo-document-picker';
import { File, FileMode } from 'expo-file-system';
import { decodeText, MAX_TEXT_BYTES, WorkspaceError } from './text';
import { detectFormat, formatForMime, MAX_PDF_BYTES, MAX_PDF_PAGES, mimeFor, pageMarkedText } from './formats';

export type PickedDocument = { name: string; text: string; bytes: Uint8Array; hash: string; mime: string };
export type PickedResult = { name: string; document?: PickedDocument; error?: string };
export type DocumentSource = { uri: string; name: string; size?: number | null; mimeType?: string | null };

export async function pickDocuments(): Promise<PickedResult[] | null> {
  let response;
  try {
    response = await getDocumentAsync({
      type: ['text/plain', 'text/markdown', 'application/pdf'],
      copyToCacheDirectory: false,
      multiple: true,
    });
  } catch {
    throw new WorkspaceError('Could not open the file picker. Try again.');
  }
  if (response.canceled) return null;
  if (response.assets.length === 0) throw new WorkspaceError('No files were returned by the picker. Try again.');
  const results: PickedResult[] = [];
  for (const asset of response.assets) {
    try {
      const document = await readDocument({ uri: asset.uri, name: asset.name, size: asset.size, mimeType: asset.mimeType });
      results.push({ name: asset.name, document });
    } catch (error) {
      results.push({ name: asset.name, error: error instanceof WorkspaceError ? error.message : 'Could not read this file.' });
    }
  }
  return results;
}

export async function readDocument(input: DocumentSource): Promise<PickedDocument> {
  const format = detectFormat(input.name) ?? formatForMime(input.mimeType);
  if (!format) throw new WorkspaceError('Only PDF, TXT and Markdown files can be imported.');
  if (!/^(file|content):\/\//.test(input.uri)) throw new WorkspaceError('Choose a file saved on your device.');
  const size = input.size ?? undefined;

  if (format === 'pdf') {
    if (size !== undefined && size > MAX_PDF_BYTES) throw new WorkspaceError('Choose a PDF no larger than 8 MB.');
    const text = await extractPdfText(input.uri);
    const bytes = await readLocalFile(input.uri, MAX_PDF_BYTES);
    return { name: input.name.slice(0, 240), text, bytes, hash: await sha256(bytes), mime: mimeFor(format) };
  }

  const bytes = await readLocalFile(input.uri, MAX_TEXT_BYTES);
  const text = decodeText(bytes);
  return { name: input.name.slice(0, 240), text, bytes, hash: await sha256(bytes), mime: mimeFor(format) };
}

async function sha256(bytes: Uint8Array): Promise<string> {
  return Array.from(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, new Uint8Array(bytes))), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

async function extractPdfText(uri: string): Promise<string> {
  let pdf;
  try {
    pdf = await import('expo-pdf-text-extract');
  } catch {
    throw new WorkspaceError('PDF import needs the Knoveliq native build.');
  }
  if (!pdf.isAvailable()) throw new WorkspaceError('PDF import needs the Knoveliq native build.');

  let pageCount: number;
  try {
    pageCount = await pdf.getPageCount(uri);
  } catch (error) {
    throw pdfFailure(error);
  }
  if (pageCount < 1) throw new WorkspaceError('This PDF has no readable pages.');
  if (pageCount > MAX_PDF_PAGES) throw new WorkspaceError(`Choose a PDF with ${MAX_PDF_PAGES} pages or fewer.`);

  const pages: string[] = [];
  try {
    for (let page = 1; page <= pageCount; page++) pages.push(await pdf.extractTextFromPage(uri, page));
  } catch (error) {
    throw pdfFailure(error);
  }
  const text = pageMarkedText(pages);
  if (!text.trim()) throw new WorkspaceError('No selectable text found. Scanned PDFs need OCR.');
  return text;
}

function pdfFailure(error: unknown): WorkspaceError {
  const code = typeof error === 'object' && error !== null && 'code' in error
    ? (error as { code?: unknown }).code
    : undefined;
  if (code === 'PASSWORD_REQUIRED' || code === 'INCORRECT_PASSWORD') {
    return new WorkspaceError('Password-protected PDFs are not supported yet.');
  }
  return new WorkspaceError('Could not read text from this PDF. It may be scanned or damaged.');
}

async function readLocalFile(uri: string, max: number) {
  try {
    const file = new File(uri).open(FileMode.ReadOnly);
    const buffer = new Uint8Array(max + 1);
    let length = 0;
    try {
      while (length < buffer.length) {
        const chunk = await file.readBytes(Math.min(32 * 1024, buffer.length - length));
        if (chunk.length === 0) break;
        buffer.set(chunk, length);
        length += chunk.length;
      }
    } finally {
      file.close();
    }
    if (length > max) throw new WorkspaceError(max === MAX_PDF_BYTES ? 'Choose a PDF no larger than 8 MB.' : 'Choose a file no larger than 256 KB.');
    return buffer.subarray(0, length);
  } catch (error) {
    if (error instanceof WorkspaceError) throw error;
    throw new WorkspaceError('Could not read the selected file. Save it on your device and try again.');
  }
}
