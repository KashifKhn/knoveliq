import { digest, CryptoDigestAlgorithm } from 'expo-crypto';
import { fetch } from 'expo/fetch';
import { consumeApproval } from './approval';
import { isAllowedEndpoint } from './endpoint';
import { recordOutboundEvent } from './outbound';

export { approve, revokeApproval } from './approval';
export type { Approval } from './approval';
export { recordOutboundEvent, setOutboundRecorder } from './outbound';
export type { OutboundOutcome, OutboundRecord } from './outbound';

export class GatewayError extends Error {
  readonly code: 'sealed' | 'unauthorized' | 'network';
  constructor(code: GatewayError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

let sealed = true;

export function configureGateway(input: { isSealed: () => boolean }) {
  sealed = input.isSealed();
}

export function isSealed() {
  return sealed;
}

export async function payloadDigest(body: string): Promise<string> {
  const bytes = new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, new TextEncoder().encode(body)));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sendAuthorizedJson(input: { url: string; body: string; headers: Record<string, string>; signal: AbortSignal; meta?: { providerLabel?: string; model?: string } }): Promise<Response> {
  if (sealed) {
    recordOutboundEvent({ destination: input.url, outcome: 'sealed', ...input.meta });
    throw new GatewayError('sealed', 'Sealed mode keeps everything on this device. Nothing was sent.');
  }
  if (!isAllowedEndpoint(input.url)) {
    recordOutboundEvent({ destination: input.url, outcome: 'denied', ...input.meta });
    throw new GatewayError('unauthorized', 'This endpoint is not allowed. Use HTTPS, or a private-network HTTP address for Home mode.');
  }
  const digest = await payloadDigest(input.body);
  if (!consumeApproval(input.url, digest)) {
    recordOutboundEvent({ destination: input.url, outcome: 'denied', digest, ...input.meta });
    throw new GatewayError('unauthorized', 'This exact request was not approved for sending.');
  }
  try {
    const response = await fetch(input.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...input.headers },
      body: input.body,
      signal: input.signal,
      redirect: 'error',
    });
    recordOutboundEvent({ destination: input.url, outcome: 'sent', digest, status: response.status, ...input.meta });
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    recordOutboundEvent({ destination: input.url, outcome: 'failed', digest, ...input.meta });
    throw new GatewayError('network', 'The provider could not be reached. Check the endpoint and connection.');
  }
}
