import { GatewayError, sendAuthorizedJson, type ProviderKind, type RemoteMode } from '@/privacy/gateway';
import { extractStreamEvent, providerHeaders, type ApiFormat } from './wire';

export type StreamCallbacks = { onToken: (token: string) => void };

export type ProviderCall = {
  endpoint: string;
  format: ApiFormat;
  apiKey: string;
  body: string;
  signal: AbortSignal;
  onToken: (token: string) => void;
  mode: RemoteMode;
  providerKind: ProviderKind;
  configSignature: string;
  meta?: { providerLabel?: string; model?: string };
};

export class ProviderError extends Error {
  readonly status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export async function streamProviderChat(input: ProviderCall): Promise<string> {
  const response = await sendAuthorizedJson({
    url: input.endpoint,
    body: input.body,
    headers: providerHeaders(input.format, input.apiKey),
    signal: input.signal,
    mode: input.mode,
    providerKind: input.providerKind,
    configSignature: input.configSignature,
    meta: input.meta,
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) throw new ProviderError('The provider rejected the API key.', response.status);
    if (response.status === 429) throw new ProviderError('The provider is rate limiting requests. Try again later.', response.status);
    throw new ProviderError(`The provider returned an error (${response.status}).`, response.status);
  }
  const body = response.body;
  if (!body) throw new ProviderError('The provider returned an empty response.');
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let content = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === '[DONE]') {
        if (data === '[DONE]') return content;
        continue;
      }
      let parsed: unknown;
      try {
        parsed = JSON.parse(data);
      } catch {
        continue;
      }
      const event = extractStreamEvent(input.format, parsed);
      if (event.error) throw new ProviderError(event.error);
      if (event.text) {
        content += event.text;
        input.onToken(event.text);
      }
      if (event.done) return content;
    }
  }
  return content;
}

export { GatewayError };
