import { useCallback, useEffect, useState } from 'react';
import { workspace, type BranchFamily } from '@/database/workspace';

export function useChatBranches(chatId: number) {
  const [family, setFamily] = useState<BranchFamily | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setFamily(await workspace.chats.family(chatId));
      setError(false);
    } catch {
      setError(true);
    }
  }, [chatId]);

  useEffect(() => { void load(); }, [load]);

  const createBranch = useCallback(async (title: string) => {
    setBusy(true);
    try {
      return await workspace.chats.branch(chatId, family?.forkMessageId ?? null, title);
    } finally {
      setBusy(false);
    }
  }, [chatId, family?.forkMessageId]);

  return { family, error, busy, load, createBranch };
}
