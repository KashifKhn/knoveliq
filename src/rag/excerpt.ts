const TERM = /[\p{L}\p{N}\p{M}]+/gu;

export type Excerpt = { text: string; start: number; end: number };

export function excerptAroundQuery(text: string, query: string, limit: number): Excerpt {
  if (text.length <= limit) return { text, start: 0, end: text.length };
  const terms = [...new Set((query.match(TERM) ?? []).map((term) => term.toLowerCase()))]
    .sort((a, b) => b.length - a.length)
    .slice(0, 4);
  let index = -1;
  for (const term of terms) {
    const found = text.toLowerCase().indexOf(term);
    if (found >= 0) {
      index = found;
      break;
    }
  }
  const center = index >= 0 ? index : 0;
  let start = Math.max(0, Math.min(center - Math.floor(limit / 2), text.length - limit));
  if (start > 0) {
    const space = text.indexOf(' ', start);
    if (space >= 0 && space < center) start = space + 1;
  }
  let end = Math.min(text.length, start + limit);
  if (end < text.length) {
    const space = text.lastIndexOf(' ', end);
    if (space > center) end = space;
  }
  const raw = text.slice(start, end);
  const trimmed = raw.trim();
  if (!trimmed) return { text: '', start, end: start };
  start += raw.length - raw.trimStart().length;
  end = start + trimmed.length;
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return { text: `${prefix}${trimmed}${suffix}`, start, end };
}

export function excerptBody(excerpt: string): string {
  return excerpt.replace(/^…/, '').replace(/…$/, '').trim();
}

export function chunkExcerpt(body: string, query: string, locator: number, chunkText: string, limit: number): Excerpt {
  if (!body) {
    const excerpt = excerptAroundQuery(chunkText, query, limit);
    return { text: excerpt.text, start: locator + excerpt.start, end: locator + excerpt.end };
  }
  const windowStart = Math.max(0, locator);
  const windowEnd = Math.min(body.length, locator + chunkText.length);
  const excerpt = excerptAroundQuery(body.slice(windowStart, windowEnd), query, limit);
  return { text: excerpt.text, start: windowStart + excerpt.start, end: windowStart + excerpt.end };
}

export function locateExcerpt(body: string, excerpt: string, near: number, radius = 400): number {
  const needle = excerptBody(excerpt);
  if (!needle) return -1;
  const from = Math.max(0, near - radius);
  const exact = body.indexOf(needle, from);
  if (exact >= 0) return exact;
  const firstLine = needle.split('\n')[0]?.trim();
  if (firstLine && firstLine.length >= 16) {
    const found = body.indexOf(firstLine, from);
    if (found >= 0) return found;
  }
  for (const length of [240, 160, 100, 60, 32]) {
    const part = needle.slice(0, length).trim();
    if (part.length < 16) break;
    const found = body.indexOf(part, from);
    if (found >= 0) return found;
  }
  return -1;
}
