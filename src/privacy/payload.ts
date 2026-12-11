export type RemoteTurn = { role: 'user' | 'assistant'; content: string; restricted: boolean };
export type RemoteSource = { text: string; restricted: boolean };
export type RemoteMessage = { role: string; content: string };
export type RemotePayload = { model: string; messages: RemoteMessage[]; stream: boolean; max_tokens: number; temperature?: number; top_p?: number };

export type RemoteRequest =
  | { ok: true; endpoint: string; body: string; payload: RemotePayload; excluded: number }
  | { ok: false; reason: string };

export function buildRemoteRequest(input: {
  endpoint: string;
  model: string;
  system: string;
  history: readonly RemoteTurn[];
  question: string;
  sources?: readonly RemoteSource[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
}): RemoteRequest {
  let excluded = 0;
  const messages: RemoteMessage[] = [{ role: 'system', content: input.system }];
  for (const turn of input.history) {
    if (turn.restricted) {
      excluded += 1;
      continue;
    }
    messages.push({ role: turn.role, content: turn.content });
  }
  const sources = (input.sources ?? []).filter((source) => {
    if (source.restricted) excluded += 1;
    return !source.restricted;
  });
  if (sources.length > 0) {
    const block = sources.map((source, index) => `[S${index + 1}] ${source.text}`).join('\n');
    messages.push({ role: 'system', content: `Sources available for this reply:\n${block}` });
  } else if ((input.sources ?? []).length > 0) {
    return { ok: false, reason: 'Your selected sources are marked private, so their content was not sent. Nothing left your device.' };
  }
  messages.push({ role: 'user', content: input.question });
  const payload: RemotePayload = { model: input.model, messages, stream: true, max_tokens: input.maxTokens ?? 1024, temperature: input.temperature, top_p: input.topP };
  const endpoint = `${input.endpoint.replace(/\/+$/, '')}/chat/completions`;
  return { ok: true, endpoint, body: JSON.stringify(payload), payload, excluded };
}
