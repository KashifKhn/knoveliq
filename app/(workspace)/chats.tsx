import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button, Card, Chip, Copy, Dialog, EmptyState, Field, MenuRow, Notice, Page, ScreenHeader, Segmented } from '@/components/atelier';
import { useChats } from '@/features/chats/useChats';
import type { ChatRow } from '@/database/workspace';
import { useTheme } from '@/theme';

const MODE_LABEL: Record<string, string> = { general: 'General', documents: 'Documents', mixed: 'Mixed' };

export default function Chats() {
  const router = useRouter();
  const { colors, fontScale } = useTheme();
  const { chats, error, busy, start, remove, rename, pin, archive } = useChats();
  const [query, setQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [menuFor, setMenuFor] = useState<ChatRow | null>(null);
  const [renameFor, setRenameFor] = useState<ChatRow | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const term = query.trim().toLowerCase();
  const visible = (chats ?? []).filter((chat) =>
    chat.archived === showArchived && (!term || chat.title.toLowerCase().includes(term)));

  return <Page tabs>
    <ScreenHeader title="Chats" subtitle="General and document-grounded conversations." />
    <TextInput value={query} onChangeText={setQuery} placeholder="Search chats" accessibilityLabel="Search chats"
      placeholderTextColor={colors.muted} autoCorrect={false} returnKeyType="search"
      style={[styles.search, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card, fontSize: Math.round(15 * fontScale), lineHeight: Math.round(22 * fontScale) }]} />
    <Segmented options={[{ value: 'active', label: 'Active' }, { value: 'archived', label: 'Archived' }]}
      value={showArchived ? 'archived' : 'active'} onChange={(value) => setShowArchived(value === 'archived')} />
    <View style={styles.row}>
      <Button label="New general chat" disabled={busy} onPress={() => void start('general', false).then((path) => path && router.push(path))} />
      <Button quiet label="Temporary" onPress={() => void start('general', true).then((path) => path && router.push(path))} />
    </View>
    <View style={styles.row}>
      <Button quiet label="Chat with documents" disabled={busy} onPress={() => void start('documents', false).then((path) => path && router.push(path))} />
      <Button quiet label="Mixed" disabled={busy} onPress={() => void start('mixed', false).then((path) => path && router.push(path))} />
    </View>
    {error && <Notice error message="Could not read your chats." />}
    {!error && visible.length === 0 && <EmptyState
      title={term ? 'No matching chats' : showArchived ? 'No archived chats' : 'No chats yet'}
      body={term ? 'Try different words.' : showArchived ? 'Archived chats stay private on this device until you delete them.' : 'Start a general, document or mixed chat. Temporary chats are never stored.'} />}
    {visible.map((chat) => <Pressable key={chat.id} accessibilityRole="button" onPress={() => router.push(`/chat/${chat.id}?mode=${chat.mode}`)}>
      <Card>
        <View style={styles.cardHead}>
          <Copy variant="title" numberOfLines={1}>{chat.title}</Copy>
          <Pressable accessibilityRole="button" accessibilityLabel={`Actions for ${chat.title}`} onPress={() => setMenuFor(chat)}>
            <Copy variant="mono" muted>Manage</Copy>
          </Pressable>
        </View>
        <View style={styles.row}>
          <Chip label={MODE_LABEL[chat.mode] ?? chat.mode} muted />
          <Chip label={`${chat.messageCount} messages`} muted />
          {chat.pinned && <Chip label="Pinned" />}
          {chat.archived && <Chip label="Archived" muted />}
        </View>
      </Card>
    </Pressable>)}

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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  search: { minHeight: 48, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, fontFamily: 'Manrope_400Regular' },
});
