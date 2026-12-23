const active = new Set<AbortController>();

export function trackAbortable(controller: AbortController): () => void {
  active.add(controller);
  return () => { active.delete(controller); };
}

export function abortAllJobs(): void {
  for (const controller of [...active]) controller.abort();
}
