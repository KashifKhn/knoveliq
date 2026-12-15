export const PART_SIZE = 1400;

export function splitDocument(body: string): string[] {
  return body.match(/[\s\S]{1,1400}(?=$|\r?\n)|[\s\S]{1,1400}/gu) ?? [];
}

export function partIndexForLocator(parts: readonly string[], locator: number | undefined): number {
  if (locator === undefined) return 0;
  let offset = 0;
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index] ?? '';
    if (locator < offset + part.length) return index;
    offset += part.length;
  }
  return Math.max(0, parts.length - 1);
}

export function partStart(parts: readonly string[], index: number): number {
  let offset = 0;
  for (let i = 0; i < index && i < parts.length; i++) offset += parts[i]?.length ?? 0;
  return offset;
}

export function stripPageMarkers(text: string): { text: string; map: number[] } {
  const marker = /\[Page \d+\]\n?/g;
  const map = new Array<number>(text.length + 1);
  let output = '';
  let last = 0;
  let match: RegExpExecArray | null;
  const copy = (segment: string, sourceStart: number) => {
    for (let index = 0; index < segment.length; index++) {
      map[sourceStart + index] = output.length;
      output += segment[index];
    }
  };
  while ((match = marker.exec(text))) {
    copy(text.slice(last, match.index), last);
    for (let index = 0; index < match[0].length; index++) map[match.index + index] = output.length;
    last = match.index + match[0].length;
  }
  copy(text.slice(last), last);
  map[text.length] = output.length;
  return { text: output, map };
}
