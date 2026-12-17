export type ApiFormat = 'openai' | 'anthropic';
export type ProviderKind = 'cloud' | 'home';

export type ApiFormatInfo = {
  value: ApiFormat;
  label: string;
  shortLabel: string;
  endpoint: string;
  auth: string;
  description: string;
  defaultBaseUrl: string;
  baseUrlPlaceholder: string;
  modelPlaceholder: string;
};

export const API_FORMATS: readonly ApiFormatInfo[] = [
  {
    value: 'openai',
    label: 'OpenAI-compatible',
    shortLabel: 'OpenAI',
    endpoint: '/v1/chat/completions',
    auth: 'Bearer API key',
    description: 'OpenAI, OpenRouter, Groq, Ollama, LM Studio, vLLM and other compatible servers.',
    defaultBaseUrl: 'https://api.openai.com/v1',
    baseUrlPlaceholder: 'https://api.openai.com/v1',
    modelPlaceholder: 'gpt-4o-mini',
  },
  {
    value: 'anthropic',
    label: 'Anthropic',
    shortLabel: 'Anthropic',
    endpoint: '/v1/messages',
    auth: 'x-api-key header',
    description: 'Claude models through the Anthropic Messages API.',
    defaultBaseUrl: 'https://api.anthropic.com',
    baseUrlPlaceholder: 'https://api.anthropic.com',
    modelPlaceholder: 'claude-3-5-haiku-latest',
  },
];

export function formatInfo(format: ApiFormat): ApiFormatInfo {
  return API_FORMATS.find((entry) => entry.value === format) ?? API_FORMATS[0]!;
}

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

export function providerHeaders(format: ApiFormat, apiKey: string): Record<string, string> {
  if (format === 'anthropic') {
    return {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    };
  }
  return { Authorization: `Bearer ${apiKey}` };
}

export function providerTestBody(format: ApiFormat, model: string): string {
  const payload: Record<string, unknown> = {
    model: model.trim(),
    messages: [{ role: 'user', content: 'Reply with the single word: pong' }],
    max_tokens: 1,
    stream: false,
  };
  if (format === 'anthropic') delete payload.stream;
  return JSON.stringify(payload);
}

export type StreamEvent = { text?: string; done?: boolean; error?: string };

export function extractStreamEvent(format: ApiFormat, parsed: unknown): StreamEvent {
  if (typeof parsed !== 'object' || parsed === null) return {};
  if (format === 'anthropic') {
    const type = (parsed as { type?: unknown }).type;
    if (type === 'message_stop') return { done: true };
    if (type === 'content_block_delta') {
      const delta = (parsed as { delta?: unknown }).delta;
      if (typeof delta !== 'object' || delta === null) return {};
      const text = (delta as { text?: unknown }).text;
      return typeof text === 'string' ? { text } : {};
    }
    if (type === 'error') {
      const error = (parsed as { error?: unknown }).error;
      const message = typeof error === 'object' && error !== null
        ? (error as { message?: unknown }).message
        : undefined;
      return { error: typeof message === 'string' && message.trim() ? message : 'The provider reported an error.' };
    }
    return {};
  }
  const choices = (parsed as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return {};
  const first = choices[0];
  if (typeof first !== 'object' || first === null) return {};
  const delta = (first as { delta?: unknown }).delta;
  if (typeof delta !== 'object' || delta === null) return {};
  const content = (delta as { content?: unknown }).content;
  return typeof content === 'string' ? { text: content } : {};
}
