export type TurnMessage = { role: 'user' | 'assistant'; dbId?: number };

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
