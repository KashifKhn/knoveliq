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
