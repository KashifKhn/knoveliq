export type TurnMessage = { role: 'user' | 'assistant'; dbId?: number; key?: string; content?: string };

export function hydrateTurnIds<T extends TurnMessage>(messages: readonly T[], persisted: ReadonlyMap<string, number>): T[] {
  return messages.map((message) => {
    if (message.dbId !== undefined || !message.key) return message;
    const dbId = persisted.get(message.key);
    return dbId === undefined ? message : { ...message, dbId };
  });
}

export function undoPlan<T extends TurnMessage>(messages: readonly T[]): {
  lastUserIndex: number;
  removed: T[];
  text: string;
} | null {
  const lastUserIndex = messages.map((message) => message.role).lastIndexOf('user');
  const lastUser = messages[lastUserIndex];
  if (!lastUser || typeof lastUser.content !== 'string') return null;
  return { lastUserIndex, removed: messages.slice(lastUserIndex), text: lastUser.content };
}

export function regeneratePlan<T extends TurnMessage>(messages: readonly T[]): {
  lastUserIndex: number;
  lastUser: T;
  prior: T[];
  tailIds: number[];
} | null {
  const lastUserIndex = messages.map((message) => message.role).lastIndexOf('user');
  const lastUser = messages[lastUserIndex];
  if (!lastUser) return null;
  return {
    lastUserIndex,
    lastUser,
    prior: messages.slice(0, lastUserIndex),
    tailIds: messages.slice(lastUserIndex + 1)
      .map((message) => message.dbId)
      .filter((id): id is number => typeof id === 'number'),
  };
}
