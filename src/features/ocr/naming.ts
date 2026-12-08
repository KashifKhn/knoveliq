export function ocrDocumentName(fileName: string): string {
  const base = fileName.replace(/\.[^.]+$/, '').trim().slice(0, 200);
  return `${base || 'Scanned image'} (OCR).txt`;
}
