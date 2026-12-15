import { digest, CryptoDigestAlgorithm } from 'expo-crypto';
import { fetch } from 'expo/fetch';
import { consumeApproval, type ProviderKind } from './approval';
import { isAllowedEndpoint, type RemoteMode } from './endpoint';
import { recordOutboundEvent } from './outbound';

export { approve, revokeApproval } from './approval';
export type { Approval, ProviderKind, RemoteMode } from './approval';
export { recordOutboundEvent, setOutboundRecorder } from './outbound';
export type { OutboundOutcome, OutboundRecord } from './outbound';

export class GatewayError extends Error {
  readonly code: 'sealed' | 'unauthorized' | 'network';
  constructor(code: GatewayError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

let readMode: () => RemoteMode = () => 'sealed';

export function configureGateway(input: { getMode: () => RemoteMode }) {
  readMode = input.getMode;
}

export function currentMode(): RemoteMode {
  return readMode();
}

export function isSealed() {
  return currentMode() === 'sealed';
}

export async function payloadDigest(body: string): Promise<string> {
  const bytes = new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, new TextEncoder().encode(body)));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function sendAuthorizedJson(input: {
  url: string;
  body: string;
  headers: Record<string, string>;
  signal: AbortSignal;
  mode: RemoteMode;
  providerKind?: ProviderKind;
  configSignature?: string;
  meta?: { providerLabel?: string; model?: string };
}): Promise<Response> {
  const mode = currentMode();
  if (mode === 'sealed' || input.mode === 'sealed') {
    recordOutboundEvent({ destination: input.url, outcome: 'sealed', ...input.meta });
    throw new GatewayError('sealed', 'Sealed mode keeps everything on this device. Nothing was sent.');
  }
  if (input.mode !== mode) {
    recordOutboundEvent({ destination: input.url, outcome: 'denied', ...input.meta });
    throw new GatewayError('unauthorized', 'The privacy mode changed. Review and approve this request again.');
  }
  if (!isAllowedEndpoint(input.url, input.mode)) {
    recordOutboundEvent({ destination: input.url, outcome: 'denied', ...input.meta });
    throw new GatewayError('unauthorized', 'This endpoint is not allowed for the selected mode.');
  }
  const digest = await payloadDigest(input.body);
  if (!consumeApproval(input.url, digest, {
    mode: input.mode,
    providerKind: input.providerKind,
    configSignature: input.configSignature,
  })) {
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
