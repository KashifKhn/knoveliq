import { useSyncExternalStore } from 'react';
import { heavyWorkActive, subscribeHeavyWork } from './activity';

export function useHeavyWorkActive(): boolean {
  return useSyncExternalStore(subscribeHeavyWork, heavyWorkActive, heavyWorkActive);
}
