import type { Evidence } from './citations';

export type CitationHealth = {
  stale: boolean;
  staleNames: string[];
  conflicting: boolean;
  conflictNames: string[];
};

const EMPTY: CitationHealth = { stale: false, staleNames: [], conflicting: false, conflictNames: [] };

export function analyzeCitations(evidence: readonly Evidence[], currentRevisions: ReadonlyMap<number, number>): CitationHealth {
  if (evidence.length === 0) return EMPTY;
  const staleNames = new Set<string>();
  const byDocument = new Map<number, Set<number>>();
  for (const entry of evidence) {
    if (entry.revision === undefined) continue;
    const current = currentRevisions.get(entry.documentId);
    if (current === undefined || current !== entry.revision) staleNames.add(entry.documentName);
    const revisions = byDocument.get(entry.documentId) ?? new Set<number>();
    revisions.add(entry.revision);
    byDocument.set(entry.documentId, revisions);
  }
  const conflictNames = [...byDocument.entries()]
    .filter(([, revisions]) => revisions.size > 1)
    .map(([documentId]) => evidence.find((entry) => entry.documentId === documentId)?.documentName ?? 'Source');
  return {
    stale: staleNames.size > 0,
    staleNames: [...staleNames],
    conflicting: conflictNames.length > 0,
    conflictNames,
  };
}
