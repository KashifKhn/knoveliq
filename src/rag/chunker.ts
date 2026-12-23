export const CHUNK_TARGET = 900;
export const CHUNK_OVERLAP = 120;
export const CHUNKER_VERSION = 'paragraph-v3';

export type Chunk = { seq: number; locator: number; text: string };

type Segment = { start: number; text: string };

export function chunkText(text: string): Chunk[] {
  const segments: Segment[] = [];
  for (const paragraph of paragraphs(text)) segments.push(...bounded(paragraph));
  const spans: { start: number; end: number }[] = [];
  let current: { start: number; end: number } | null = null;
  for (const segment of segments) {
    const end = segment.start + segment.text.length;
    if (current && end - current.start > CHUNK_TARGET) {
      spans.push(current);
      current = null;
    }
    if (!current) current = { start: segment.start, end };
    else current.end = end;
  }
  if (current) spans.push(current);
  return spans.map((span, index) => {
    if (index === 0) return { seq: 0, locator: span.start, text: text.slice(span.start, span.end) };
    const previous = spans[index - 1]!;
    const locator = previous.end - previous.start <= CHUNK_OVERLAP
      ? span.start
      : tailStart(text, previous.start, previous.end);
    return { seq: index, locator, text: text.slice(locator, span.end) };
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
  const text = paragraph.text;
  const segments: Segment[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    while (cursor < text.length && /\s/.test(text[cursor]!)) cursor += 1;
    if (cursor >= text.length) break;
    const maxEnd = Math.min(text.length, cursor + CHUNK_TARGET);
    const end = maxEnd >= text.length ? text.length : cutPoint(text, cursor, maxEnd);
    let trimmedEnd = end;
    while (trimmedEnd > cursor && /\s/.test(text[trimmedEnd - 1]!)) trimmedEnd -= 1;
    if (trimmedEnd > cursor) segments.push({ start: paragraph.start + cursor, text: text.slice(cursor, trimmedEnd) });
    cursor = end;
  }
  return segments;
}

function cutPoint(text: string, start: number, maxEnd: number): number {
  let fallback = -1;
  for (let index = maxEnd; index > start + 1; index -= 1) {
    if (!/\s/.test(text[index] ?? '')) continue;
    if (fallback < 0) fallback = index;
    const previous = text[index - 1]!;
    if (previous === '\n' || /[.!?…]/.test(previous)) return index;
  }
  return fallback > start + 1 ? fallback : maxEnd;
}

function tailStart(text: string, start: number, end: number): number {
  if (end - start <= CHUNK_OVERLAP) return start;
  const wanted = end - CHUNK_OVERLAP;
  for (let index = wanted; index < end; index += 1) {
    if (!/\s/.test(text[index]!)) continue;
    let next = index + 1;
    while (next < end && /\s/.test(text[next]!)) next += 1;
    return next < end ? next : wanted;
  }
  return wanted;
}
