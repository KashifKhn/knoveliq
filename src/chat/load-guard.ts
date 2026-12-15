type Keyed = { key: string; dbId?: number };

export function mergeLoadedMessages<T extends Keyed>(loaded: readonly T[], local: readonly T[]): T[] {
  if (local.length === 0) return [...loaded];
  const localKeys = new Set(local.map((message) => message.key));
  const localIds = new Set(local.map((message) => message.dbId).filter((id): id is number => typeof id === 'number'));
  const missing = loaded.filter((message) => !localKeys.has(message.key)
    && (message.dbId === undefined || !localIds.has(message.dbId)));
  return [...missing, ...local];
}
