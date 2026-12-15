import { useEffect, useState } from 'react';
import { workspace } from '@/database/workspace';
import { partIndexForLocator, splitDocument } from './document-parts';
import { pageForLocator } from './formats';

export type Document = { name: string; mime: string; revision: number; currentRevision: number; page: number; body: string; parts: string[] };
export type State = { status: 'loading' | 'missing' | 'error' } | { status: 'ready'; document: Document };

export function useDocument(id: number, locator?: number, revision?: number) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    if (!Number.isSafeInteger(id) || id < 1) { setState({ status: 'missing' }); return; }
    setState({ status: 'loading' });
    void workspace.documents.openAt(id, revision).then((row) => {
      if (!active) return;
      if (!row) { setState({ status: 'missing' }); return; }
      const parts = splitDocument(row.body);
      setState({ status: 'ready', document: {
        name: row.name,
        mime: row.mime,
        revision: row.revision,
        currentRevision: row.currentRevision,
        page: pageForLocator(row.body, locator ?? 0),
        body: row.body,
        parts,
      } });
    }).catch(() => { if (active) setState({ status: 'error' }); });
    return () => { active = false; };
  }, [id, locator, revision, attempt]);
  const partIndex = state.status === 'ready' ? partIndexForLocator(state.document.parts, locator) : 0;
  return { state, partIndex, retry: () => setAttempt((value) => value + 1) };
}
