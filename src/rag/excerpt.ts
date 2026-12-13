const TERM = /[\p{L}\p{N}\p{M}]+/gu;

export function excerptAroundQuery(text: string, query: string, limit: number): string {
  if (text.length <= limit) return text;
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
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return `${prefix}${text.slice(start, end).trim()}${suffix}`;
}
