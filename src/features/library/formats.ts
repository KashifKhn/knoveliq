export type DocumentFormat = 'text' | 'markdown' | 'pdf';

export const MAX_PDF_BYTES = 8 * 1024 * 1024;
export const MAX_PDF_PAGES = 200;

export function detectFormat(name: string): DocumentFormat | undefined {
  if (/\.pdf$/i.test(name)) return 'pdf';
  if (/\.(md|markdown)$/i.test(name)) return 'markdown';
  if (/\.txt$/i.test(name)) return 'text';
  return undefined;
}

export function formatForMime(mime: string | null | undefined): DocumentFormat | undefined {
  const base = mime?.split(';')[0]?.trim().toLowerCase();
  if (base === 'application/pdf') return 'pdf';
  if (base === 'text/markdown') return 'markdown';
  if (base === 'text/plain') return 'text';
  return undefined;
}

export function mimeFor(format: DocumentFormat): string {
  if (format === 'pdf') return 'application/pdf';
  if (format === 'markdown') return 'text/markdown';
  return 'text/plain';
}

export function isPdf(mime: string | null | undefined): boolean {
  return mime === 'application/pdf';
}

export function pageMarkedText(pages: readonly string[]): string {
  return pages
    .flatMap((text, index) => {
      const trimmed = text.trim();
      return trimmed ? [`[Page ${index + 1}]\n${trimmed}`] : [];
    })
    .join('\n\n');
}

export function pageForLocator(text: string, locator: number): number {
  const before = text.slice(0, Math.max(0, Math.min(locator, text.length)));
  const matches = [...before.matchAll(/\[Page (\d+)\]/g)];
  const last = matches[matches.length - 1];
  return last ? Number(last[1]) : 1;
}
