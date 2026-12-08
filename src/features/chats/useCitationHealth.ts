import { useCallback, useEffect, useMemo, useState } from 'react';
import { workspace } from '@/database/workspace';
import { analyzeCitations, type CitationHealth } from '@/rag/staleness';
import type { UiMessage } from './useChatSession';

export function useCitationHealth(messages: readonly UiMessage[]) {
  const [revisions, setRevisions] = useState<Map<number, number>>(new Map());
  const ids = useMemo(
    () => [...new Set(messages.flatMap((message) => [...message.evidence, ...message.retrieved].map((entry) => entry.documentId)))],
    [messages],
  );
  const key = ids.join(',');

  useEffect(() => {
    let active = true;
    if (ids.length === 0) {
      setRevisions(new Map());
      return;
    }
    void workspace.documents.currentRevisions(ids).then((map) => {
      if (active) setRevisions(map);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [key]);

  return useCallback((message: UiMessage): CitationHealth => analyzeCitations([...message.evidence, ...message.retrieved], revisions), [revisions]);
}
