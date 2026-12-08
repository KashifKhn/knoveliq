export function normalizeTranscript(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
