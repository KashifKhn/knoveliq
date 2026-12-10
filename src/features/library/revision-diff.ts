export type DiffLine = { type: 'context' | 'added' | 'removed'; text: string };

export type RevisionDiff = {
  added: number;
  removed: number;
  lines: DiffLine[];
  hidden: number;
};

const PREVIEW_LINES = 14;
const MAX_LCS_LINES = 200;

function splitLines(text: string): string[] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

function middleDiff(before: string[], after: string[]): DiffLine[] {
  if (before.length <= MAX_LCS_LINES && after.length <= MAX_LCS_LINES) {
    const rows = before.length;
    const columns = after.length;
    const table = Array.from({ length: rows + 1 }, () => new Uint16Array(columns + 1));
    for (let row = 1; row <= rows; row++) {
      for (let column = 1; column <= columns; column++) {
        table[row]![column] = before[row - 1] === after[column - 1]
          ? table[row - 1]![column - 1]! + 1
          : Math.max(table[row - 1]![column]!, table[row]![column - 1]!);
      }
    }
    const lines: DiffLine[] = [];
    let row = rows;
    let column = columns;
    while (row > 0 || column > 0) {
      if (row > 0 && column > 0 && before[row - 1] === after[column - 1]) {
        lines.push({ type: 'context', text: before[row - 1]! });
        row -= 1;
        column -= 1;
      } else if (column > 0 && (row === 0 || table[row]![column - 1]! >= table[row - 1]![column]!)) {
        lines.push({ type: 'added', text: after[column - 1]! });
        column -= 1;
      } else {
        lines.push({ type: 'removed', text: before[row - 1]! });
        row -= 1;
      }
    }
    return lines.reverse();
  }
  return [
    ...before.map((text): DiffLine => ({ type: 'removed', text })),
    ...after.map((text): DiffLine => ({ type: 'added', text })),
  ];
}

export function diffRevisions(beforeText: string, afterText: string): RevisionDiff {
  const before = splitLines(beforeText);
  const after = splitLines(afterText);
  let prefix = 0;
  while (prefix < before.length && prefix < after.length && before[prefix] === after[prefix]) prefix += 1;
  let suffix = 0;
  while (
    suffix < before.length - prefix
    && suffix < after.length - prefix
    && before[before.length - 1 - suffix] === after[after.length - 1 - suffix]
  ) suffix += 1;

  const middle = middleDiff(
    before.slice(prefix, before.length - suffix),
    after.slice(prefix, after.length - suffix),
  );
  const added = middle.filter((line) => line.type === 'added').length;
  const removed = middle.filter((line) => line.type === 'removed').length;
  const entries: DiffLine[] = [
    ...before.slice(Math.max(0, prefix - 2), prefix).map((text): DiffLine => ({ type: 'context', text })),
    ...middle,
    ...after.slice(after.length - suffix, after.length - suffix + 2).map((text): DiffLine => ({ type: 'context', text })),
  ];

  const firstChange = entries.findIndex((line) => line.type !== 'context');
  const start = firstChange < 0 ? 0 : Math.max(0, firstChange - 2);
  const lines = entries.slice(start, start + PREVIEW_LINES);
  return { added, removed, lines, hidden: Math.max(0, entries.length - lines.length) };
}
