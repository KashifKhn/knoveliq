import type { ApiFormat } from '../providers/wire.ts';

export type ProviderIdentity = {
  kind: 'cloud' | 'home';
  format: ApiFormat;
  label: string;
  baseUrl: string;
  model: string;
  apiKeyRef: string;
};

export function providerSignature(input: ProviderIdentity): string {
  return [input.kind, input.format, input.baseUrl.replace(/\/+$/, ''), input.model, input.apiKeyRef, input.label].join('\u0000');
}
