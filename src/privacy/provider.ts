import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import type { ApiFormat } from '../providers/wire.ts';

export type ProviderIdentity = {
  kind: 'cloud' | 'home';
  format: ApiFormat;
  label: string;
  baseUrl: string;
  model: string;
  apiKeyRef: string;
  apiKey?: string;
};

export function providerSignature(input: ProviderIdentity): string {
  const keyFingerprint = input.apiKey ? bytesToHex(sha256(utf8ToBytes(input.apiKey))) : '';
  return [input.kind, input.format, input.baseUrl.replace(/\/+$/, ''), input.model, input.apiKeyRef, keyFingerprint, input.label].join('\u0000');
}
