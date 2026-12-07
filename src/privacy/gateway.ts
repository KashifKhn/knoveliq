import { digest, CryptoDigestAlgorithm } from 'expo-crypto';
import { fetch } from 'expo/fetch';

export class GatewayError extends Error {
  readonly code: 'sealed' | 'unauthorized' | 'network';
  constructor(code: GatewayError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

export type Approval = { destination: string; digest: string };

let sealed = true;
let approval: Approval | null = null;

export function configureGateway(input: { isSealed: () => boolean }) {
  sealed = input.isSealed();
}

export function isSealed() {
  return sealed;
}

export function approve(input: { destination: string; body: string; digest: string }) {
  approval = { destination: input.destination, digest: input.digest };
}

export function revokeApproval() {
  approval = null;
}

export async function payloadDigest(body: string): Promise<string> {
  const bytes = new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, new TextEncoder().encode(body)));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sendAuthorizedJson(input: { url: string; body: string; headers: Record<string, string>; signal: AbortSignal }): Promise<Response> {
  if (sealed) throw new GatewayError('sealed', 'Sealed mode keeps everything on this device. Nothing was sent.');
  const digest = await payloadDigest(input.body);
  if (!approval || approval.destination !== input.url || approval.digest !== digest) {
    throw new GatewayError('unauthorized', 'This exact request was not approved for sending.');
  }
  try {
    const response = await fetch(input.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...input.headers },
      body: input.body,
      signal: input.signal,
    });
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new GatewayError('network', 'The provider could not be reached. Check the endpoint and connection.');
  }
}
