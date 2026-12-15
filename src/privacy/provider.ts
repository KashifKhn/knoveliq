export type ProviderIdentity = {
  kind: 'cloud' | 'home';
  label: string;
  baseUrl: string;
  model: string;
  apiKeyRef: string;
};

export function providerSignature(input: ProviderIdentity): string {
  return [input.kind, input.baseUrl.replace(/\/+$/, ''), input.model, input.apiKeyRef, input.label].join('\u0000');
}
