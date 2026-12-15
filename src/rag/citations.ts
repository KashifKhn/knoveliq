export type Evidence = { id: string; documentId: number; documentName: string; locator: number; end?: number; excerpt: string; revision?: number; similarity?: number };

export type CitedAnswer = { content: string; used: Evidence[]; unverified: boolean; restricted: boolean };

export function answerRestriction(
  evidence: readonly Evidence[],
  restrictedDocIds: ReadonlySet<number>,
  cited: CitedAnswer,
  restrictedInputs = false,
): boolean {
  return restrictedInputs || cited.restricted || evidence.some((entry) => restrictedDocIds.has(entry.documentId));
}

export function applyCitations(text: string, evidence: readonly Evidence[], restrictedDocIds: ReadonlySet<number>): CitedAnswer {
  const byId = new Map(evidence.map((entry) => [entry.id, entry]));
  const used = new Map<string, Evidence>();
  let unverified = false;
  const content = text.replace(/\[S(\d+)\]/g, (match: string, digits: string) => {
    const entry = byId.get(`S${digits}`);
    if (!entry) {
      unverified = true;
      return '';
    }
    used.set(entry.id, entry);
    return match;
  });
  const usedList = [...used.values()];
  return {
    content: content.trim(),
    used: usedList,
    unverified,
    restricted: usedList.some((entry) => restrictedDocIds.has(entry.documentId)),
  };
}
