export type ApiFormat = 'openai' | 'anthropic';
export type RemoteTurn = { role: 'user' | 'assistant'; content: string; restricted: boolean };
export type RemoteSource = { text: string; restricted: boolean };
export type RemoteMessage = { role: string; content: string };
export type RemotePayload = {
  model: string;
  messages: RemoteMessage[];
  stream?: boolean;
  max_tokens: number;
  temperature?: number;
  top_p?: number;
  system?: string;
};

export type RemoteRequest =
  | { ok: true; format: ApiFormat; endpoint: string; body: string; payload: RemotePayload; excluded: number }
  | { ok: false; reason: string };

export function providerEndpoint(baseUrl: string, format: ApiFormat): string {
  const base = baseUrl.trim().replace(/\/+$/, '');
  if (!base) return '';
  if (format === 'anthropic') {
    if (/\/messages$/.test(base)) return base;
    if (/\/v1$/.test(base)) return `${base}/messages`;
    return `${base}/v1/messages`;
  }
  if (/\/chat\/completions$/.test(base)) return base;
  if (/\/v1$/.test(base)) return `${base}/chat/completions`;
  return `${base}/v1/chat/completions`;
}

export function buildRemoteRequest(input: {
  endpoint: string;
  format?: ApiFormat;
  model: string;
  system: string;
  history: readonly RemoteTurn[];
  question: string;
  sources?: readonly RemoteSource[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
}): RemoteRequest {
  const format = input.format ?? 'openai';
  let excluded = 0;
  const history: RemoteMessage[] = [];
  for (const turn of input.history) {
    if (turn.restricted) {
      excluded += 1;
      continue;
    }
    history.push({ role: turn.role, content: turn.content });
  }
  const sources = (input.sources ?? []).filter((source) => {
    if (source.restricted) excluded += 1;
    return !source.restricted;
  });
  const allowedSources = (input.sources ?? []).length;
  if (allowedSources > 0 && sources.length === 0) {
    return { ok: false, reason: 'Your selected sources are marked private, so their content was not sent. Nothing left your device.' };
  }
  const block = sources.map((source, index) => `[S${index + 1}] ${source.text}`).join('\n');
  const endpoint = providerEndpoint(input.endpoint, format);
  if (format === 'anthropic') {
    const question = sources.length > 0
      ? `${input.question}\n\nSources available for this reply:\n${block}`
      : input.question;
    const payload: RemotePayload = {
      model: input.model,
      system: input.system,
      messages: [...history, { role: 'user', content: question }],
      max_tokens: input.maxTokens ?? 1024,
      temperature: input.temperature,
      top_p: input.topP,
      stream: true,
    };
    return { ok: true, format, endpoint, body: JSON.stringify(payload), payload, excluded };
  }
  const messages: RemoteMessage[] = [{ role: 'system', content: input.system }, ...history];
  if (sources.length > 0) {
    messages.push({ role: 'system', content: `Sources available for this reply:\n${block}` });
  }
  messages.push({ role: 'user', content: input.question });
  const payload: RemotePayload = {
    model: input.model,
    messages,
    max_tokens: input.maxTokens ?? 1024,
    temperature: input.temperature,
    top_p: input.topP,
    stream: true,
  };
  return { ok: true, format, endpoint, body: JSON.stringify(payload), payload, excluded };
}
