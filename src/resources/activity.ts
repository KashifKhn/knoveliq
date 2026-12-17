type Listener = () => void;

let active = 0;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of [...listeners]) listener();
}

export function beginHeavyWork(): void {
  active += 1;
  emit();
}

export function endHeavyWork(): void {
  active = Math.max(0, active - 1);
  emit();
}

export function heavyWorkActive(): boolean {
  return active > 0;
}

export function subscribeHeavyWork(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
