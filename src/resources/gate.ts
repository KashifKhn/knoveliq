export class GateError extends Error {}

type Waiter = { owner: string; resolve: () => void; reject: (error: Error) => void; signal?: AbortSignal; onAbort: () => void };

let holder: string | null = null;
const waiters: Waiter[] = [];

export async function acquireGate(owner: string, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) throw new GateError('The job was canceled before it started.');
  if (holder === owner) throw new GateError('This job already holds the AI resource.');
  if (holder === null) {
    holder = owner;
    return;
  }
  return new Promise<void>((resolve, reject) => {
    const waiter: Waiter = { owner, resolve, reject, onAbort: () => void 0 };
    const onAbort = () => {
      const index = waiters.indexOf(waiter);
      if (index >= 0) {
        waiters.splice(index, 1);
        reject(new GateError('The job was canceled while waiting for resources.'));
      }
    };
    waiter.onAbort = onAbort;
    signal?.addEventListener('abort', onAbort, { once: true });
    waiters.push(waiter);
  });
}

export function releaseGate(owner: string): void {
  if (holder !== owner) return;
  const next = waiters.shift();
  if (next) {
    next.signal?.removeEventListener('abort', next.onAbort);
    holder = next.owner;
    next.resolve();
    return;
  }
  holder = null;
}
