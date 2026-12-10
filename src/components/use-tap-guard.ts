import { useCallback, useRef } from 'react';

export function useTapGuard(delay = 600) {
  const locked = useRef(false);
  return useCallback((action: () => void) => {
    if (locked.current) return;
    locked.current = true;
    action();
    setTimeout(() => { locked.current = false; }, delay);
  }, [delay]);
}
