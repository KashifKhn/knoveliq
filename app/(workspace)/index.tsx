import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button, Card, Copy, Dialog, Gem, Heading, MenuRow, ModeSeal, Notice, Page } from '@/components/atelier';
import { useWorkspace } from '@/features/workspace/state';
import { workspace } from '@/database/workspace';
import type { ChatRow, CollectionRow } from '@/database/workspace';
import { useTheme } from '@/theme';
import { formatCount } from '@/format';

export default function Home() {
  const router = useRouter();
  const { state, changeMode } = useWorkspace();
  const { colors, fontScale } = useTheme();
  const [modeOpen, setModeOpen] = useState(false);
  const [ask, setAsk] = useState('');
  const [recent, setRecent] = useState<ChatRow[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [summary, setSummary] = useState<{ documents: number; chats: number; models: number } | null>(null);
  const [error, setError] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    void Promise.all([
      workspace.chats.list(),
      workspace.collections.list(),
      workspace.stats.storage(),
      workspace.models.list(),
    ]).then(([rows, cols, counts, models]) => {
      if (!active) return;
      setRecent(rows.filter((chat) => !chat.archived).slice(0, 3));
      setCollections(cols);
      setSummary({ documents: counts?.documents ?? 0, chats: counts?.chats ?? 0, models: models.length });
      setError(false);
    }).catch(() => {
      if (active) setError(true);
    });
    return () => { active = false; };
  }, []));

  const mode = state.status === 'ready' ? state.mode : 'sealed';
  const reduceMotion = state.status === 'ready' ? state.reduceMotion : false;
  const [busy, setBusy] = useState(false);
  async function newChat() {
    if (busy) return;
    setBusy(true);
    try {
      const id = await workspace.chats.create({ title: 'New chat', mode: 'general' });
      router.push(`/chat/${id}?mode=general`);
    } finally {
      setBusy(false);
    }
  }
  async function askNow() {
    const text = ask.trim();
    if (!text || busy) return;
    setBusy(true);
    try {
      const id = await workspace.chats.create({ title: text.slice(0, 48), mode: 'general' });
      setAsk('');
      router.push(`/chat/${id}?mode=general&draft=${encodeURIComponent(text)}`);
    } finally {
      setBusy(false);
    }
  }
  return <Page tabs>
    <View style={styles.hero}>
      <Gem pulse={busy && !reduceMotion} />
      <ModeSeal mode={mode === 'cloud' ? 'open' : mode === 'home' ? 'home' : 'sealed'} onPress={() => setModeOpen(true)} />
    </View>
    <Heading title="Your private workspace" caption="Your knowledge. Your device. Your choice." />
    <View style={styles.askRow}>
      <TextInput value={ask} onChangeText={setAsk} placeholder="Ask anything" accessibilityLabel="Ask anything"
        placeholderTextColor={colors.muted} returnKeyType="send" onSubmitEditing={() => void askNow()} multiline
        style={[styles.ask, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card, fontSize: Math.round(15 * fontScale), lineHeight: Math.round(22 * fontScale) }]} />
      <Button label="Ask" disabled={!ask.trim() || busy} onPress={() => void askNow()} />
    </View>
    <View style={styles.row}>
      <Button label="New chat" disabled={busy} onPress={() => void newChat()} />
      <Button quiet label="Temporary chat" onPress={() => void router.push('/chat/temp?mode=general')} />
    </View>
    <Card>
      <Copy variant="title">Your Library</Copy>
      <Copy muted>Import a PDF, TXT or Markdown file and search it offline. No AI model needed.</Copy>
      <Button quiet label="Open Library" onPress={() => router.navigate('/library')} />
      <Button quiet label="Knowledge map" onPress={() => router.push('/graph')} />
    </Card>
    <Card>
      <Copy variant="title">Chat with documents</Copy>
      <Copy muted>Ask questions about your files with citations back to the source.</Copy>
      <Button quiet label="Start document chat" onPress={() => void router.push('/chats')} />
    </Card>
    <Card>
      <Copy variant="title">Study</Copy>
      <Copy muted>Saved prompts, notes, flashcards and quiz questions stay on this device.</Copy>
      <Button quiet label="Open Study" onPress={() => void router.push('/study')} />
    </Card>
    {summary && <Card>
      <Copy variant="title">Workspace status</Copy>
      <Copy muted>{formatCount(summary.documents, 'document')} · {formatCount(summary.chats, 'chat')} · {formatCount(summary.models, 'model')} installed</Copy>
      <Copy muted>{summary.models === 0
        ? 'Keyword search works now. Install a model in Models for AI chat, or use a provider you approve.'
        : 'Models are installed. In Sealed mode everything stays on this device.'}</Copy>
    </Card>}
    {collections.length > 0 && <View style={styles.group}>
      <Copy variant="heading">Collections</Copy>
      {collections.slice(0, 3).map((collection) => <Pressable key={collection.id} accessibilityRole="button"
        onPress={() => router.push(`/collection/${collection.id}`)}>
        <Card>
          <Copy numberOfLines={1}>{collection.name}</Copy>
          <Copy muted>{formatCount(collection.documents, 'document')}</Copy>
        </Card>
      </Pressable>)}
    </View>}
    {recent.length > 0 && <View style={styles.group}>
      <Copy variant="heading">Recent chats</Copy>
      {recent.map((chat) => <Pressable key={chat.id} accessibilityRole="button" onPress={() => router.push(`/chat/${chat.id}?mode=${chat.mode}`)}>
        <Card><Copy numberOfLines={1}>{chat.title}</Copy></Card>
      </Pressable>)}
    </View>}
    {error && <Notice message="Recent chats could not be loaded." />}
    <Button quiet label="Settings" onPress={() => router.push('/settings')} />

    <Dialog visible={modeOpen} title="Privacy mode" onClose={() => setModeOpen(false)}>
      <Copy muted>Choose where approved answers run. Retrieval and keyword search always stay on this device.</Copy>
      <MenuRow label="Sealed · Offline" description="No app-initiated network requests. Local generation and search only." onPress={() => { void changeMode('sealed'); setModeOpen(false); }} />
      <MenuRow label="Open · Cloud AI" description="Only the exact request you approve is sent to a provider you configure." onPress={() => { void changeMode('cloud'); setModeOpen(false); }} />
      <MenuRow label="Home network · Private server" description="Approved requests go to your own OpenAI-compatible server." onPress={() => { void changeMode('home'); setModeOpen(false); }} />
      <Button quiet label="Manage providers" onPress={() => { setModeOpen(false); router.push('/settings'); }} />
      <Button quiet label="Close" onPress={() => setModeOpen(false)} />
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  group: { gap: 8 },
  askRow: { gap: 10 },
  ask: { minHeight: 48, maxHeight: 120, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, paddingTop: 12, fontFamily: 'Manrope_400Regular' },
});
