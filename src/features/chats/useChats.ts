import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { workspace, type ChatRow } from '@/database/workspace';
import type { ChatMode } from '@/chat/prompt';
import { chatConsentKey, revokeChatConsent } from '@/privacy/chat-consent';

export function useChats() {
  const [chats, setChats] = useState<ChatRow[] | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    void workspace.chats.list().then((rows) => {
      if (active) { setChats(rows); setError(false); }
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, []));

  async function start(mode: ChatMode, temporary: boolean) {
    if (temporary) return `/chat/temp?mode=${mode}`;
    setBusy(true);
    try {
      const title = mode === 'general' ? 'New chat' : mode === 'documents' ? 'Document chat' : 'Mixed chat';
      const id = await workspace.chats.create({ title, mode });
      return `/chat/${id}?mode=${mode}`;
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    const active = await workspace.vaults.active().catch(() => null);
    const key = active ? chatConsentKey(active.id, id) : null;
    if (key) revokeChatConsent(key);
    await workspace.chats.delete(id).catch(() => undefined);
    setChats((current) => current?.filter((row) => row.id !== id) ?? null);
  }

  async function rename(id: number, title: string) {
    const trimmed = title.trim().slice(0, 80);
    if (!trimmed) return;
    await workspace.chats.touch(id, trimmed).catch(() => undefined);
    setChats((current) => current?.map((row) => (row.id === id ? { ...row, title: trimmed } : row)) ?? null);
  }

  async function pin(id: number, pinned: boolean) {
    await workspace.chats.setPinned(id, pinned).catch(() => undefined);
    setChats((current) => current?.map((row) => (row.id === id ? { ...row, pinned } : row)) ?? null);
  }

  async function archive(id: number, archived: boolean) {
    await workspace.chats.setArchived(id, archived).catch(() => undefined);
    setChats((current) => current?.map((row) => (row.id === id ? { ...row, archived } : row)) ?? null);
  }

  return { chats, error, busy, start, remove, rename, pin, archive };
}
