import { useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Copy, Dialog, EmptyState, Field, MenuRow, Notice, Page } from '@/components/atelier';
import { FloatingAction, Icon, PreviewRow, SearchField, WorkspaceHeader } from '@/components/shell';
import { useChats } from '@/features/chats/useChats';
import { type ChatRow } from '@/database/workspace';
import { modeColor, radii, spacing, useTheme, type ExecutionTone } from '@/theme';

type Filter = 'all' | 'pinned' | 'documents' | 'general' | 'archived';

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pinned', label: 'Pinned' },
  { value: 'documents', label: 'Documents' },
  { value: 'general', label: 'General' },
  { value: 'archived', label: 'Archived' },
];

const MODE_TONE: Record<string, ExecutionTone> = { documents: 'sealed', mixed: 'open', general: 'home' };

const STARTERS: readonly { label: string; prompt: string }[] = [
  { label: 'Explain a hard concept', prompt: 'Explain a difficult concept in simple terms and give one concrete example.' },
  { label: 'Draft a study plan', prompt: 'Create a short, practical study plan for a topic I am learning.' },
  { label: 'Compare two options', prompt: 'Compare two options and list the trade-offs for each.' },
];
const ACTION_WIDTH = 48;
const SWIPE_DISTANCE = ACTION_WIDTH * 3;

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
  const { colors } = useTheme();
  const router = useRouter();
  const { chats, error, busy, start, remove, rename, pin, archive } = useChats();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<ChatRow | null>(null);
  const [renameFor, setRenameFor] = useState<ChatRow | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ChatRow | null>(null);

  function startWith(prompt: string) {
    setSheetOpen(false);
    void start('general', false).then((path) => path && router.push(`${path}&draft=${encodeURIComponent(prompt)}`));
  }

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

  return <Page tabs contentStyle={styles.content}
    overlay={<FloatingAction iconOnly label="New chat" icon="square-edit-outline" onPress={() => setSheetOpen(true)} disabled={busy} />}>
    <WorkspaceHeader title="Chats" right={<Text style={[styles.threads, { color: colors.textVariant }]}>
      {(chats ?? []).length} {(chats ?? []).length === 1 ? 'thread' : 'threads'}
    </Text>} />

    <SearchField value={query} onChangeText={setQuery} placeholder="Search conversations" />

    <View style={styles.chips}>
      {FILTERS.map((item) => <FilterChip key={item.value} label={item.label} selected={filter === item.value}
        onPress={() => setFilter(item.value)} />)}
    </View>

    {error && <Notice error message="Could not read your chats." />}
    {!error && visible.length === 0 && <EmptyState
      title={query.trim() ? 'No matching chats' : filter === 'archived' ? 'No archived chats' : filter === 'pinned' ? 'No pinned chats' : 'No chats yet'}
      body={query.trim() ? 'Try different words.' : filter === 'archived' ? 'Archived chats stay private on this device until you delete them.' : 'Start a general, document, mixed or temporary chat.'} />}
    {visible.map((chat) => <SwipeChatRow key={chat.id} chat={chat} tone={MODE_TONE[chat.mode] ?? 'sealed'}
      onOpen={() => router.push(`/chat/${chat.id}?mode=${chat.mode}`)}
      onPin={() => void pin(chat.id, !chat.pinned)}
      onArchive={() => void archive(chat.id, !chat.archived)}
      onDelete={() => setDeleteTarget(chat)}
      onManage={() => setMenuFor(chat)} />)}

    <Dialog visible={sheetOpen} title="New chat" onClose={() => setSheetOpen(false)}>
      <MenuRow label="General chat" description="Plain conversation, no document grounding."
        onPress={() => { setSheetOpen(false); void start('general', false).then((path) => path && router.push(path)); }} />
      <MenuRow label="Chat with documents" description="Answers stay grounded in a chosen scope."
        onPress={() => { setSheetOpen(false); void start('documents', false).then((path) => path && router.push(path)); }} />
      <MenuRow label="Mixed chat" description="General and document-grounded turns."
        onPress={() => { setSheetOpen(false); void start('mixed', false).then((path) => path && router.push(path)); }} />
      <MenuRow label="Temporary chat" description="Never stored; cleared when it ends."
        onPress={() => { setSheetOpen(false); void start('general', true).then((path) => path && router.push(path)); }} />
      <Copy variant="label" muted>Starter prompts</Copy>
      {STARTERS.map((starter) => <MenuRow key={starter.label} label={starter.label} description={starter.prompt}
        onPress={() => startWith(starter.prompt)} />)}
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
          onPress={() => { const target = menuFor; setMenuFor(null); setDeleteTarget(target); }} />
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

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete chat?"
      message={deleteTarget ? `Removes “${deleteTarget.title}” and its messages from this device. It cannot be undone.` : ''}
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void remove(deleteTarget.id);
        setDeleteTarget(null);
      }} />
  </Page>;
}

function FilterChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={`Filter chats by ${label}`} onPress={onPress}
    hitSlop={{ top: 10, bottom: 10, left: 4, right: 4 }}
    style={[styles.chip, {
      borderColor: selected ? colors.gold : colors.outline,
      backgroundColor: selected ? colors.primaryContainer : colors.containerLow,
    }]}>
    <Text style={[styles.chipLabel, { color: selected ? colors.sealed : colors.textVariant }]}>{label}</Text>
  </Pressable>;
}

function SwipeChatRow({ chat, tone, onOpen, onPin, onArchive, onDelete, onManage }: {
  chat: ChatRow;
  tone: ExecutionTone;
  onOpen: () => void;
  onPin: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onManage: () => void;
}) {
  const { colors } = useTheme();
  const offset = useRef(new Animated.Value(0)).current;
  const isOpen = useRef(false);
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
    onPanResponderMove: (_event, gesture) => {
      const base = isOpen.current ? -SWIPE_DISTANCE : 0;
      offset.setValue(Math.max(-SWIPE_DISTANCE, Math.min(0, base + gesture.dx)));
    },
    onPanResponderRelease: (_event, gesture) => {
      const shouldOpen = gesture.dx < -40 || (isOpen.current && gesture.dx < 40);
      isOpen.current = shouldOpen;
      Animated.spring(offset, { toValue: shouldOpen ? -SWIPE_DISTANCE : 0, useNativeDriver: true, bounciness: 0 }).start();
    },
  })).current;

  const runClose = (action: () => void) => {
    action();
    isOpen.current = false;
    closeSwipe(offset);
  };

  const snippet = chat.lastMessage?.split('\n')[0]?.trim() || 'No messages yet';

  return <View style={[styles.swipeWrap, { backgroundColor: colors.containerLow }]}>
    <View style={styles.swipeActions}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${chat.pinned ? 'Unpin' : 'Pin'} ${chat.title}`}
        onPress={() => runClose(onPin)} style={[styles.swipeButton, { backgroundColor: colors.primaryContainer, borderLeftColor: colors.outline }]}>
        <Icon name="pin-outline" size={18} color={colors.sealed} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`${chat.archived ? 'Unarchive' : 'Archive'} ${chat.title}`}
        onPress={() => runClose(onArchive)} style={[styles.swipeButton, { backgroundColor: colors.container, borderLeftColor: colors.outline }]}>
        <Icon name="archive-outline" size={18} color={colors.textVariant} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${chat.title}`}
        onPress={() => runClose(onDelete)} style={[styles.swipeButton, { backgroundColor: colors.containerLow, borderLeftColor: colors.outline }]}>
        <Icon name="delete-outline" size={18} color={colors.error} />
      </Pressable>
    </View>
    <Animated.View {...pan.panHandlers} style={{ transform: [{ translateX: offset }] }}>
      <PreviewRow dot={modeColor(colors, tone)} title={chat.title} subtitle={snippet}
        trailing={relativeTime(chat.updatedAt)} onPress={onOpen} onLongPress={onManage} />
    </Animated.View>
  </View>;
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, paddingBottom: 152, gap: 16 },
  threads: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 4 },
  chip: { borderRadius: radii.chip, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 4, minHeight: 48, justifyContent: 'center' },
  chipLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  swipeWrap: { borderRadius: radii.card, overflow: 'hidden' },
  swipeActions: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, flexDirection: 'row', justifyContent: 'flex-end' },
  swipeButton: { width: ACTION_WIDTH, alignItems: 'center', justifyContent: 'center', borderLeftWidth: StyleSheet.hairlineWidth, height: '100%' },
});
