export type RemoteMode = 'sealed' | 'cloud' | 'home';
export type ProviderKind = 'cloud' | 'home';

export type Approval = {
  destination: string;
  digest: string;
  mode: RemoteMode;
  providerKind?: ProviderKind;
  configSignature?: string;
  expiresAt?: number;
};

export type ApprovalContext = {
  mode: RemoteMode;
  providerKind?: ProviderKind;
  configSignature?: string;
};

const TTL_MS = 10 * 60 * 1000;

let approval: Approval | null = null;

export function approve(next: Omit<Approval, 'expiresAt'> & { expiresAt?: number }): void {
  approval = { ...next, expiresAt: next.expiresAt ?? Date.now() + TTL_MS };
}

export function revokeApproval(): void {
  approval = null;
}

export function consumeApproval(destination: string, digest: string, context: ApprovalContext): boolean {
  if (!approval) return false;
  if (approval.expiresAt !== undefined && Date.now() > approval.expiresAt) {
    approval = null;
    return false;
  }
  if (approval.destination !== destination || approval.digest !== digest) return false;
  if (approval.mode !== context.mode) return false;
  if (context.providerKind && approval.providerKind !== context.providerKind) return false;
  if (context.configSignature && approval.configSignature !== context.configSignature) return false;
  approval = null;
  return true;
}
