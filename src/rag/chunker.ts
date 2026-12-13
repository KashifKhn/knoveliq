export const CHUNK_TARGET = 900;
export const CHUNK_OVERLAP = 120;
export const CHUNKER_VERSION = 'paragraph-v2';

export type Chunk = { seq: number; locator: number; text: string };

type Segment = { start: number; text: string };

export function chunkText(text: string): Chunk[] {
  const segments: Segment[] = [];
  for (const paragraph of paragraphs(text)) segments.push(...bounded(paragraph));
  const chunks: Segment[] = [];
  let current: string[] = [];
  let start = 0;
  let length = 0;
  const flush = () => {
    if (current.length === 0) return;
    chunks.push({ start, text: current.join('\n') });
    current = [];
    length = 0;
  };
  for (const segment of segments) {
    if (length > 0 && length + segment.text.length + 1 > CHUNK_TARGET) flush();
    if (length === 0) start = segment.start;
    current.push(segment.text);
    length += segment.text.length + 1;
  }
  flush();
  return chunks.map((chunk, index) => {
    const previous = chunks[index - 1];
    if (index === 0 || !previous) return { seq: index, locator: chunk.start, text: chunk.text };
    const tail = overlap(previous.text);
    return { seq: index, locator: chunk.start, text: `${tail}${tail ? '\n' : ''}${chunk.text}` };
  });
}

function paragraphs(text: string): Segment[] {
  const separator = /(?:\r?\n[ \t]*\r?\n+|\r?\n(?=#{1,6}[ \t]))/g;
  const result: Segment[] = [];
  let begin = 0;
  for (let match = separator.exec(text); match; match = separator.exec(text)) {
    push(result, text.slice(begin, match.index), begin);
    begin = match.index + match[0].length;
  }
  push(result, text.slice(begin), begin);
  return result;
}

function push(result: Segment[], text: string, start: number) {
  const trimmed = text.trim();
  if (trimmed) result.push({ start: start + text.indexOf(trimmed[0]!), text: trimmed });
}

function bounded(paragraph: Segment): Segment[] {
  if (paragraph.text.length <= CHUNK_TARGET) return [paragraph];
  const sentences = paragraph.text.match(/[^.!?…\n]+(?:[.!?…]+["')\]]*|\n|$)/g) ?? [paragraph.text];
  const segments: Segment[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current.length > 0 && current.length + sentence.length > CHUNK_TARGET) {
      segments.push({ start: paragraph.start, text: current.trim() });
      current = tail(current);
    }
    if (sentence.length > CHUNK_TARGET) {
      for (const piece of windows(sentence)) {
        if (current.length + piece.length > CHUNK_TARGET && current.trim()) {
          segments.push({ start: paragraph.start, text: current.trim() });
          current = tail(current);
        }
        current = `${current} ${piece}`.trim();
      }
      continue;
    }
    current = `${current} ${sentence}`.trim();
  }
  if (current.trim()) segments.push({ start: paragraph.start, text: current.trim() });
  return segments;
}

function windows(sentence: string): string[] {
  const words = sentence.split(/\s+/);
  const pieces: string[] = [];
  let current: string[] = [];
  let length = 0;
  for (const word of words) {
    if (length > 0 && length + word.length + 1 > CHUNK_TARGET) {
      pieces.push(current.join(' '));
      current = tail(current.join(' ')).split(/\s+/).filter(Boolean);
      length = current.join(' ').length;
    }
    current.push(word);
    length += word.length + 1;
  }
  if (current.length > 0) pieces.push(current.join(' '));
  return pieces;
}

function overlap(text: string): string {
  if (text.length <= CHUNK_OVERLAP) return text;
  const slice = text.slice(-CHUNK_OVERLAP);
  const space = slice.indexOf(' ');
  return (space === -1 ? slice : slice.slice(space + 1)).trim();
}

function tail(text: string): string {
  return overlap(text) ? `${overlap(text)} ` : '';
}
