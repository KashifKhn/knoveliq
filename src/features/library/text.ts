export const MAX_TEXT_BYTES = 256 * 1024;

const TERM = /[\p{L}\p{N}\p{M}]+/gu;
const IDENTIFIER = /[\p{L}\p{N}]+(?:[-_/][\p{L}\p{N}]+)+/gu;
const QUOTED = /["“]([^"”]+)["”]/g;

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

function phraseFrom(value: string): string | undefined {
  const normalized = (value.match(TERM) ?? []).join(' ');
  return normalized ? `"${normalized}"` : undefined;
}

function identifierPhrase(value: string): string | undefined {
  return /\d/.test(value) ? phraseFrom(value.replace(/[-_/]/g, ' ')) : undefined;
}

export function keywordQuery(input: string): string {
  const source = input.slice(0, 256);
  const phrases: string[] = [];
  const consumed = new Set<string>();
  for (const match of source.matchAll(QUOTED)) {
    const value = match[1] ?? '';
    const phrase = phraseFrom(value);
    if (phrase) phrases.push(phrase);
    for (const term of value.match(TERM) ?? []) consumed.add(term.toLowerCase());
  }
  for (const match of source.matchAll(IDENTIFIER)) {
    const phrase = identifierPhrase(match[0]);
    if (!phrase) continue;
    phrases.push(phrase);
    for (const term of match[0].match(TERM) ?? []) consumed.add(term.toLowerCase());
  }
  const terms = (source.match(TERM) ?? [])
    .filter((term) => !consumed.has(term.toLowerCase()))
    .map((term) => `"${term}"`);
  return [...new Set([...phrases, ...terms])].slice(0, 12).join(' OR ');
}
