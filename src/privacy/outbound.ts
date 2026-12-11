export type OutboundOutcome = 'sent' | 'denied' | 'failed' | 'sealed';
export type OutboundRecord = {
  destination: string;
  providerLabel?: string;
  model?: string;
  digest?: string;
  outcome: OutboundOutcome;
  status?: number;
};

let recorder: ((record: OutboundRecord) => void) | undefined;

export function setOutboundRecorder(next: ((record: OutboundRecord) => void) | undefined) {
  recorder = next;
}

export function recordOutboundEvent(entry: OutboundRecord) {
  try {
    recorder?.(entry);
  } catch {
    recorder = undefined;
  }
}
