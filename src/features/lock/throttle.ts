export type Throttle = { failures: number; blockedUntil: number };

export const EMPTY_THROTTLE: Throttle = { failures: 0, blockedUntil: 0 };
export const MAX_FAILURES = 5;
export const BLOCK_MS = 30_000;

export function recordFailure(state: Throttle, now: number): Throttle {
  const failures = state.failures + 1;
  if (failures >= MAX_FAILURES) return { failures: 0, blockedUntil: now + BLOCK_MS };
  return { failures, blockedUntil: state.blockedUntil };
}

export function blockedSeconds(state: Throttle, now: number): number {
  return Math.max(0, Math.ceil((state.blockedUntil - now) / 1000));
}
