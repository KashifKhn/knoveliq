import type { OutboundOutcome } from '@/database/workspace';

export function destinationHost(destination: string): string {
  try {
    return new URL(destination).host;
  } catch {
    return destination;
  }
}

export const OUTCOME_LABEL: Record<OutboundOutcome, string> = {
  sent: 'Sent',
  denied: 'Blocked',
  failed: 'Failed',
  sealed: 'Blocked · Sealed',
};

export function outcomeTone(outcome: OutboundOutcome): 'gold' | 'muted' | 'error' {
  if (outcome === 'sent') return 'gold';
  if (outcome === 'failed') return 'error';
  return 'muted';
}
