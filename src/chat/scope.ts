export type GenerationScope = { search: boolean; abstain: boolean };

export function resolveGenerationScope(mode: 'general' | 'documents' | 'mixed', documentIds: readonly number[]): GenerationScope {
  if (mode === 'general') return { search: false, abstain: false };
  if (documentIds.length === 0) return { search: false, abstain: mode === 'documents' };
  return { search: true, abstain: false };
}
