export type KeyDecision = 'use' | 'create' | 'missing' | 'invalid';

export function decideKey(stored: string | null, databaseExists: boolean): KeyDecision {
  if (stored === null) return databaseExists ? 'missing' : 'create';
  return /^[a-f0-9]{64}$/.test(stored) ? 'use' : 'invalid';
}
