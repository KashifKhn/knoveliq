export type Approval = { destination: string; digest: string; expiresAt?: number };

const TTL_MS = 10 * 60 * 1000;

let approval: Approval | null = null;

export function approve(next: { destination: string; digest: string; expiresAt?: number }): void {
  approval = { destination: next.destination, digest: next.digest, expiresAt: next.expiresAt ?? Date.now() + TTL_MS };
}

export function revokeApproval(): void {
  approval = null;
}

export function consumeApproval(destination: string, digest: string): boolean {
  if (!approval) return false;
  if (approval.expiresAt !== undefined && Date.now() > approval.expiresAt) {
    approval = null;
    return false;
  }
  if (approval.destination !== destination || approval.digest !== digest) return false;
  approval = null;
  return true;
}
