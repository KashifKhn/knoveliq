import type { PromptTurn } from './prompt';

export type HistoryTurn = PromptTurn & { restricted: boolean };

type HistorySource = { role: 'user' | 'assistant'; content: string; state: string; restricted: boolean };

export function selectHistory(messages: readonly HistorySource[], limit: number): HistoryTurn[] {
  return messages
    .filter((message) => message.state !== 'failed' && message.content.trim().length > 0)
    .slice(-limit)
    .map((message) => ({ role: message.role, content: message.content, restricted: message.restricted }));
}

export function historyHasRestricted(history: readonly Pick<HistoryTurn, 'restricted'>[]): boolean {
  return history.some((turn) => turn.restricted);
}
