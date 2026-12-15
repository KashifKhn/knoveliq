export type ExecutionMode = 'sealed' | 'cloud' | 'home';
export type ExecutionTone = 'sealed' | 'open' | 'home';

export function resolveEffectiveMode(mode: ExecutionMode, providerEnabled: boolean): ExecutionMode {
  return providerEnabled ? mode : 'sealed';
}

export function executionTone(mode: ExecutionMode): ExecutionTone {
  if (mode === 'cloud') return 'open';
  if (mode === 'home') return 'home';
  return 'sealed';
}

export const MODE_LABEL: Record<ExecutionMode, string> = {
  sealed: 'Sealed',
  cloud: 'Open · Cloud AI',
  home: 'Home network',
};
