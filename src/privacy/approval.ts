export type Approval = { destination: string; digest: string };

let approval: Approval | null = null;

export function approve(next: Approval): void {
  approval = next;
}

export function revokeApproval(): void {
  approval = null;
}

export function consumeApproval(destination: string, digest: string): boolean {
  if (!approval || approval.destination !== destination || approval.digest !== digest) return false;
  approval = null;
  return true;
}
