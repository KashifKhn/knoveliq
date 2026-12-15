import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Copy, Dialog, Gem, MenuRow, Notice, Page } from '@/components/atelier';
import { AskBar, Carousel, CollectionTile, Icon, IconButton, ModePill, PreviewRow, QuickCard, SectionRow, StatusStrip, type IconName } from '@/components/shell';
import { useWorkspace } from '@/features/workspace/state';
import { effectiveMode, executionTone } from '@/features/workspace/mode';
import { workspaceIconName } from '@/features/workspace/identity';
import { workspace } from '@/database/workspace';
import type { ChatRow, CollectionRow } from '@/database/workspace';
import { catalogEntry } from '@/models/catalog';
import { modelsDiskBytes } from '@/models/downloader';
import { modeColor, useTheme, type ExecutionTone } from '@/theme';
import { formatCount } from '@/format';
import { PROVIDER_REQUESTS_ENABLED } from '@/pilot';

const MODE_TONE: Record<string, ExecutionTone> = { documents: 'sealed', mixed: 'open', general: 'home' };
const COLLECTION_ICONS: readonly IconName[] = ['school-outline', 'briefcase-outline', 'bookmark-outline', 'file-document-outline'];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function relativeTime(updatedAt: number): string {
  const minutes = Math.max(0, Math.round((Date.now() - updatedAt) / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d`;
  return new Date(updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function snippetFor(chat: ChatRow): string {
  const line = chat.lastMessage?.split('\n')[0]?.trim();
  if (line) return line;
  if (chat.mode === 'documents') return 'Grounded in your documents';
  if (chat.mode === 'mixed') return 'General and document turns';
  return 'General conversation';
}

export default function Home() {
  const router = useRouter();
  const { state, changeMode } = useWorkspace();
  const { colors, dark } = useTheme();
  const [modeOpen, setModeOpen] = useState(false);
  const [ask, setAsk] = useState('');
  const [recent, setRecent] = useState<ChatRow[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [summary, setSummary] = useState<{ documents: number; chats: number } | null>(null);
  const [modelBytes, setModelBytes] = useState(0);
  const [busy, setBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    void Promise.all([
      workspace.chats.list(),
      workspace.collections.list(),
      workspace.stats.storage(),
      modelsDiskBytes().catch(() => 0),
    ]).then(([rows, cols, counts, bytes]) => {
      if (!active) return;
      setRecent(rows.filter((chat) => !chat.archived).slice(0, 3));
      setCollections(cols);
      setSummary({ documents: counts?.documents ?? 0, chats: counts?.chats ?? 0 });
      setModelBytes(bytes);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []));

  const tone: ExecutionTone = state.status === 'ready' ? executionTone(effectiveMode(state.mode)) : 'sealed';
  const reduceMotion = state.status === 'ready' ? state.reduceMotion : false;
  const activeModel = state.status === 'ready' && state.generationModel ? catalogEntry(state.generationModel) : undefined;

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

  const usedGB = modelBytes > 0 ? `${(modelBytes / (1024 * 1024 * 1024)).toFixed(1)} GB` : null;

  return <Page tabs hero contentStyle={styles.content}>
    <View style={styles.header}>
      <View style={styles.headerMain}>
        <View style={styles.sealRow}>
          <Gem size={26} pulse={busy && !reduceMotion} />
          <ModePill mode={tone} onPress={() => setModeOpen(true)} />
        </View>
        <Text accessibilityRole="header" style={[styles.greeting, { color: dark ? colors.text : colors.brandDepth }]}>{greeting()}</Text>
        {state.status === 'ready' && <Pressable accessibilityRole="button" accessibilityLabel={`Workspace ${state.workspaceName}. Switch workspace`}
          onPress={() => router.push('/workspace-switcher')} style={styles.workspaceChip}>
          <Icon name={workspaceIconName(state.workspaceIcon)} size={15} color={colors.accent} />
          <Text numberOfLines={1} style={[styles.workspaceName, { color: colors.textVariant }]}>{state.workspaceName}</Text>
          <Icon name="chevron-down" size={16} color={colors.textVariant} />
        </Pressable>}
      </View>
      <IconButton name="cog-outline" label="Settings" onPress={() => router.push('/settings')} />
    </View>

    <AskBar value={ask} onChangeText={setAsk} onSubmit={() => void askNow()}
      onAttach={() => router.navigate('/library')} onMic={() => router.push('/voice')} />

    <View style={styles.grid}>
      <QuickCard icon="book-open-page-variant-outline" label="Chat with a document" onPress={() => router.navigate('/chats')} />
      <QuickCard icon="magnify" label="Search my library" onPress={() => router.navigate('/knowledge-search')} />
      <QuickCard icon="file-document-outline" label="Summarize" onPress={() => router.navigate('/docsummary')} />
      <QuickCard icon="cards-outline" label="Study mode" onPress={() => router.push('/study')} />
    </View>

    <View style={styles.section}>
      <SectionRow title="Recent chats" actionLabel="All chats" onAction={() => router.navigate('/chats')} />
      {recent.length === 0
        ? <PreviewRow icon="message-text-outline" title="No conversations yet" subtitle="Start one from the Chats tab." onPress={() => router.navigate('/chats')} />
        : recent.map((chat) => <PreviewRow key={chat.id} dot={modeColor(colors, MODE_TONE[chat.mode] ?? 'sealed')}
          title={chat.title} subtitle={snippetFor(chat)} trailing={relativeTime(chat.updatedAt)}
          onPress={() => router.push(`/chat/${chat.id}?mode=${chat.mode}`)} />)}
    </View>

    <View style={styles.section}>
      <SectionRow title="Your collections" actionLabel="Library" onAction={() => router.navigate('/library')} />
      {collections.length === 0
        ? <CollectionTile icon="folder-outline" name="No collections yet" meta="Create one in Library" width={220} onPress={() => router.navigate('/library')} />
        : <Carousel>
          {collections.map((collection, index) => <CollectionTile key={collection.id}
            icon={COLLECTION_ICONS[index % COLLECTION_ICONS.length] ?? 'folder-outline'}
            name={collection.name} meta={formatCount(collection.documents, 'doc')} localOnly={collection.localOnly}
            width={148} onPress={() => router.push({ pathname: '/collection/[id]', params: { id: String(collection.id) } })} />)}
        </Carousel>}
    </View>

    <StatusStrip
      icon={activeModel ? 'check-circle-outline' : 'magnify'}
      label={activeModel ? `${activeModel.name} · Ready` : 'Keyword search · No model needed'}
      value={usedGB ?? `${summary?.documents ?? 0} docs`} />

    <Dialog visible={modeOpen} title="Privacy mode" onClose={() => setModeOpen(false)}>
      {PROVIDER_REQUESTS_ENABLED
        ? <Copy muted>Choose where approved answers run. Retrieval and keyword search always stay on this device.</Copy>
        : <Notice message="Local-only pilot: all answers run on this device." />}
      <MenuRow label="Sealed · Offline" description="No background network requests. Local generation and search only; downloads you start are the exception." onPress={() => { void changeMode('sealed'); setModeOpen(false); }} />
      {PROVIDER_REQUESTS_ENABLED && <>
        <MenuRow label="Open · Cloud AI" description="Only the exact request you approve is sent to a provider you configure." onPress={() => { void changeMode('cloud'); setModeOpen(false); }} />
        <MenuRow label="Home network · Private server" description="Approved requests go to your own OpenAI-compatible server." onPress={() => { void changeMode('home'); setModeOpen(false); }} />
        <MenuRow label="Manage providers" onPress={() => { setModeOpen(false); router.push('/providers'); }} />
      </>}
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, paddingBottom: 120, gap: 24 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headerMain: { flex: 1, gap: 8 },
  sealRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  workspaceChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingVertical: 2, minHeight: 44 },
  workspaceName: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, maxWidth: 220 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  section: { gap: 12 },
});
