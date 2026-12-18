import type { RemoteMode } from './endpoint';

export type ChatConsent = {
  endpoint: string;
  signature: string;
  mode: RemoteMode;
};

const grants = new Map<string, ChatConsent>();

export function chatConsentKey(vaultId: string, chatId: number): string | null {
  return vaultId && chatId > 0 ? `${vaultId}:${chatId}` : null;
}

export function grantChatConsent(key: string, consent: ChatConsent): void {
  grants.set(key, consent);
}

export function hasChatConsent(key: string, consent: ChatConsent): boolean {
  const granted = grants.get(key);
  if (!granted) return false;
  if (granted.endpoint !== consent.endpoint || granted.signature !== consent.signature || granted.mode !== consent.mode) {
    grants.delete(key);
    return false;
  }
  return true;
}

export function revokeChatConsent(key: string): void {
  grants.delete(key);
}

export function clearChatConsents(): void {
  grants.clear();
}
