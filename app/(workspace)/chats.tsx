import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button, Card, Chip, Copy, Dialog, EmptyState, Field, MenuRow, Notice, Page, ScreenHeader } from '@/components/atelier';
import { useChats } from '@/features/chats/useChats';
import { type ChatRow } from '@/database/workspace';
import { modeColor, radii, spacing, useTheme } from '@/theme';
import type { ExecutionTone } from '@/theme';

type Filter = 'all' | 'pinned' | 'documents' | 'general' | 'archived';

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pinned', label: 'Pinned' },
  { value: 'documents', label: 'Documents' },
  { value: 'general', label: 'General' },
  { value: 'archived', label: 'Archived' },
];

const MODE_TONE: Record<string, ExecutionTone> = { documents: 'sealed', mixed: 'open', general: 'home' };

function relativeTime(updatedAt: number): string {
  const minutes = Math.max(0, Math.round((Date.now() - updatedAt) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function closeSwipe(offset: Animated.Value) {
  Animated.spring(offset, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
}

export default function Chats() {
  const { colors, fontScale } = useTheme();
  const router = useRouter();
  const { chats, error, busy, start, remove, rename, pin, archive } = useChats();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<ChatRow | null>(null);
  const [renameFor, setRenameFor] = useState<ChatRow | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const visible = useMemo(() => (chats ?? []).filter((chat) => {
    if (filter === 'archived') return chat.archived;
    if (chat.archived) return false;
    if (filter === 'pinned') return chat.pinned;
    if (filter !== 'all' && chat.mode !== filter) return false;
    return true;
  }).filter((chat) => {
    const term = query.trim().toLowerCase();
    if (!term) return true;
    return chat.title.toLowerCase().includes(term) || (chat.lastMessage ?? '').toLowerCase().includes(term);
  }), [chats, filter, query]);

  return <Page tabs>
    <ScreenHeader
      title="Chats"
      right={<Copy variant="mono" muted>{(chats ?? []).length} threads</Copy>} />
    <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Copy variant="body" muted>⌕</Copy>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search conversations"
        accessibilityLabel="Search conversations"
        placeholderTextColor={colors.muted}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.search, { color: colors.text, fontSize: Math.round(15 * fontScale), lineHeight: Math.round(22 * fontScale) }]} />
    </View>
    <View style={styles.chips}>
      {FILTERS.map((item) => <Chip key={item.value} label={item.label} selected={filter === item.value}
        onPress={() => setFilter(item.value)} accessibilityLabel={`Filter chats by ${item.label}`} />)}
    </View>
    {error && <Notice error message="Could not read your chats." />}
    {!error && visible.length === 0 && <EmptyState
      title={query.trim() ? 'No matching chats' : filter === 'archived' ? 'No archived chats' : filter === 'pinned' ? 'No pinned chats' : 'No chats yet'}
      body={query.trim() ? 'Try different words.' : filter === 'archived' ? 'Archived chats stay private on this device until you delete them.' : 'Start a general, document, mixed or temporary chat from the new chat button.'} />}
    {visible.map((chat) => {
      const tone = MODE_TONE[chat.mode] ?? 'sealed';
      const snippet = chat.lastMessage?.split('\n')[0] || 'No messages yet';
      return <SwipeChatRow key={chat.id} chat={chat} tone={tone} snippet={snippet}
        onOpen={() => router.push(`/chat/${chat.id}?mode=${chat.mode}`)}
        onPin={() => void pin(chat.id, !chat.pinned)}
        onArchive={() => void archive(chat.id, !chat.archived)}
        onDelete={() => void remove(chat.id)}
        onManage={() => setMenuFor(chat)} />;
    })}

    <View style={styles.fab}>
      <Button label={busy ? 'Starting…' : 'New chat'} disabled={busy} onPress={() => setSheetOpen(true)} />
    </View>

    <Dialog visible={sheetOpen} title="New chat" onClose={() => setSheetOpen(false)}>
      <MenuRow label="General chat" description="Plain conversation, no document grounding."
        onPress={() => { setSheetOpen(false); void start('general', false).then((path) => path && router.push(path)); }} />
      <MenuRow label="Chat with documents" description="Answers stay grounded in a chosen scope."
        onPress={() => { setSheetOpen(false); void start('documents', false).then((path) => path && router.push(path)); }} />
      <MenuRow label="Mixed chat" description="General and document-grounded turns."
        onPress={() => { setSheetOpen(false); void start('mixed', false).then((path) => path && router.push(path)); }} />
      <MenuRow label="Temporary chat" description="Never stored; cleared when it ends."
        onPress={() => { setSheetOpen(false); void start('general', true).then((path) => path && router.push(path)); }} />
      <Button quiet label="Close" onPress={() => setSheetOpen(false)} />
    </Dialog>

    <Dialog visible={menuFor !== null} title={menuFor?.title ?? 'Chat'} onClose={() => setMenuFor(null)}>
      {menuFor && <>
        <MenuRow label="Open chat" onPress={() => {
          const { id, mode } = menuFor;
          setMenuFor(null);
          router.push(`/chat/${id}?mode=${mode}`);
        }} />
        <MenuRow label="Rename" onPress={() => {
          const target = menuFor;
          setMenuFor(null);
          setRenameDraft(target.title);
          setRenameFor(target);
        }} />
        <MenuRow label={menuFor.pinned ? 'Unpin chat' : 'Pin chat'} description={menuFor.pinned ? 'Return to normal ordering.' : 'Keep this chat at the top of the list.'}
          onPress={() => { void pin(menuFor.id, !menuFor.pinned); setMenuFor(null); }} />
        <MenuRow label={menuFor.archived ? 'Unarchive chat' : 'Archive chat'} description={menuFor.archived ? 'Move it back to Active.' : 'Hide it from the Active list without deleting it.'}
          onPress={() => { void archive(menuFor.id, !menuFor.archived); setMenuFor(null); }} />
        <MenuRow label="Delete chat" danger description="Removes this chat and its messages from this device."
          onPress={() => { void remove(menuFor.id); setMenuFor(null); }} />
      </>}
      <Button quiet label="Close" onPress={() => setMenuFor(null)} />
    </Dialog>

    <Dialog visible={renameFor !== null} title="Rename chat" onClose={() => setRenameFor(null)}>
      <Field label="Chat name" value={renameDraft} onChangeText={setRenameDraft} placeholder="Chat name" autoCapitalize="sentences" />
      <Button label="Save name" disabled={!renameDraft.trim()} onPress={() => {
        if (renameFor) void rename(renameFor.id, renameDraft);
        setRenameFor(null);
      }} />
      <Button quiet label="Cancel" onPress={() => setRenameFor(null)} />
    </Dialog>
  </Page>;
}

function SwipeChatRow({ chat, tone, snippet, onOpen, onPin, onArchive, onDelete, onManage }: {
  chat: ChatRow;
  tone: ExecutionTone;
  snippet: string;
  onOpen: () => void;
  onPin: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onManage: () => void;
}) {
  const { colors, fontScale } = useTheme();
  const offset = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);
  const latest = useRef({ chat, tone, snippet });
  latest.current = { chat, tone, snippet };
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderMove: (_event, gesture) => {
      const base = isOpen.current ? -150 : 0;
      offset.setValue(Math.max(-150, Math.min(0, base + gesture.dx)));
    },
    onPanResponderRelease: (_event, gesture) => {
      const shouldOpen = gesture.dx < -40 || (isOpen.current && gesture.dx < 40);
      isOpen.current = shouldOpen;
      Animated.spring(offset, { toValue: shouldOpen ? -150 : 0, useNativeDriver: true, bounciness: 0 }).start();
    },
  })).current;

  const runClose = (action: (() => void) | null) => {
    if (action) action();
    isOpen.current = false;
    closeSwipe(offset);
  };

  return <View style={[styles.swipeWrap, { backgroundColor: colors.surfaceHigh, borderColor: colors.outline }]}>
    <View style={styles.swipeActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${chat.pinned ? 'Unpin' : 'Pin'} ${chat.title}`}
        onPress={() => runClose(onPin)} style={[styles.swipeButton, { backgroundColor: colors.primaryContainer, borderLeftColor: colors.outline }]}>
        <Copy variant="label" style={{ color: colors.onPrimaryContainer }}>{chat.pinned ? 'Unpin' : 'Pin'}</Copy>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${chat.archived ? 'Unarchive' : 'Archive'} ${chat.title}`}
        onPress={() => runClose(onArchive)} style={[styles.swipeButton, { backgroundColor: colors.surfaceRaised, borderLeftColor: colors.outline }]}>
        <Copy variant="label" muted>{chat.archived ? 'Unarchive' : 'Archive'}</Copy>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${chat.title}`}
        onPress={() => runClose(onDelete)} style={[styles.swipeButton, { backgroundColor: colors.surfaceRaised, borderLeftColor: colors.outline }]}>
        <Copy variant="label" style={{ color: colors.error }}>Delete</Copy>
      </Pressable>
    </View>
    <Animated.View style={[styles.swipeContent, { transform: [{ translateX: offset }] }]}>
      <Animated.View {...pan.panHandlers}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Open ${chat.title}`}
          onLongPress={onManage} delayLongPress={400} onPress={onOpen}>
          <Card style={styles.rowCard}>
            <View style={[styles.dot, { backgroundColor: modeColor(colors, tone) }]} accessibilityLabel={tone} />
            <View style={styles.rowMain}>
              <Copy variant="label" numberOfLines={1} style={{ fontSize: Math.round(15 * fontScale) }}>{chat.title}</Copy>
              <Copy variant="body" muted numberOfLines={1}>{snippet}</Copy>
            </View>
            <Copy variant="mono" muted numberOfLines={1} style={styles.when}>{relativeTime(chat.updatedAt)}</Copy>
          </Card>
        </Pressable>
      </Animated.View>
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  searchBox: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: radii.input,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  search: { flex: 1, minWidth: 0, fontFamily: 'Manrope_400Regular', paddingVertical: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swipeWrap: { borderWidth: 1, borderRadius: radii.card, overflow: 'hidden' },
  swipeActions: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'flex-end' },
  swipeButton: { width: 62, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, height: '100%' },
  swipeContent: { backgroundColor: 'transparent' },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  when: { flexShrink: 1, textAlign: 'right' },
  fab: { marginTop: spacing.md, alignItems: 'flex-end' },
});
