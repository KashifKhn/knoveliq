import { PROVIDER_REQUESTS_ENABLED } from '@/pilot';
import { resolveEffectiveMode, type ExecutionMode } from './effective-mode';

export { executionTone, MODE_LABEL, type ExecutionMode, type ExecutionTone } from './effective-mode';

export function effectiveMode(mode: ExecutionMode): ExecutionMode {
  return resolveEffectiveMode(mode, PROVIDER_REQUESTS_ENABLED);
}
