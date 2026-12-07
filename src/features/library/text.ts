export const MAX_TEXT_BYTES = 256 * 1024;

export class WorkspaceError extends Error {}

export function decodeText(bytes: Uint8Array): string {
  if (bytes.length > MAX_TEXT_BYTES) throw new WorkspaceError('Choose a TXT file no larger than 256 KB.');
  let text: string;
  try {
    text = decodeURIComponent(Array.from(bytes, (byte) =>
      byte > 127 || byte === 37 ? `%${byte.toString(16)}` : String.fromCharCode(byte),
    ).join('')).replace(/^\uFEFF/, '');
  } catch {
    throw new WorkspaceError('Save this file as UTF-8 plain text and try again.');
  }
  if (/[\x00-\x08\x0E-\x1F]/.test(text) || !text.trim()) {
    throw new WorkspaceError('Choose a non-empty plain text file.');
  }
  return text;
}

export function keywordQuery(input: string): string {
  return (input.slice(0, 256).match(/[\p{L}\p{N}\p{M}]+/gu) ?? [])
    .slice(0, 12)
    .map((word) => `"${word}"`)
    .join(' AND ');
}
