import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, type IconName } from '@/components/shell';
import { workspace, type BookmarkRow, type HighlightRow } from '@/database/workspace';
import { partIndexForLocator, partStart, splitDocument } from '@/features/library/document-parts';
import { useTheme } from '@/theme';

type Tab = 'highlights' | 'bookmarks';

export default function DocumentBookmarks() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string; index?: string }>();
  const id = Number(params.id);
  const currentIndex = Number(params.index ?? 0);
  const valid = Number.isSafeInteger(id) && id >= 1;
  const [name, setName] = useState<string | null>(null);
  const [parts, setParts] = useState<string[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const [highlights, setHighlights] = useState<HighlightRow[]>([]);
  const [tab, setTab] = useState<Tab>('highlights');
  const [error, setError] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ id: number; kind: 'highlight' | 'bookmark' } | null>(null);

  const refresh = useCallback(() => {
    if (!valid) return;
    void Promise.all([
      workspace.documents.open(id),
      workspace.bookmarks.list(id),
      workspace.highlights.list(id),
    ]).then(([document, savedBookmarks, savedHighlights]) => {
      if (!document) { setError(true); return; }
      setName(document.name);
      setParts(splitDocument(document.body));
      setBookmarks(savedBookmarks);
      setHighlights(savedHighlights);
      setError(false);
    }).catch(() => setError(true));
  }, [id, valid]);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  async function addBookmark() {
    const index = Math.min(currentIndex, Math.max(parts.length - 1, 0));
    const excerpt = (parts[index] ?? '').trim().slice(0, 240);
    if (!excerpt) return;
    await workspace.bookmarks.add(id, partStart(parts, index), excerpt).catch(() => setError(true));
    refresh();
  }

  async function addHighlight() {
    const index = Math.min(currentIndex, Math.max(parts.length - 1, 0));
    const part = parts[index] ?? '';
    const excerpt = part.trim().slice(0, 240);
    if (!excerpt) return;
    const start = partStart(parts, index);
    await workspace.highlights.add(id, start, start + part.length, excerpt).catch(() => setError(true));
    refresh();
  }

  function openPage(locator: number) {
    router.push({ pathname: '/document/[id]', params: { id: String(id), locator: String(locator) } });
  }

  async function askAbout(excerpt: string) {
    const chatId = await workspace.chats.create({ title: `About ${name ?? 'document'}`.slice(0, 60), mode: 'documents' }).catch(() => null);
    if (!chatId) return;
    await workspace.chats.setScope(chatId, [id], []).catch(() => undefined);
    router.push(`/chat/${chatId}?mode=documents&draft=${encodeURIComponent(`Explain this passage with citations: "${excerpt}"`)}`);
  }

  const items = tab === 'highlights' ? highlights : bookmarks;

  if (!valid || (error && name === null)) return <Page>
    <DetailHeader title="Highlights & bookmarks" onBack={() => (router.canGoBack() ? router.back() : router.replace('/library'))} />
    <Notice error message={!valid ? 'Document not found.' : "Could not read this document's saved passages."} />
    <Button label="Back to Library" onPress={() => router.replace('/library')} />
  </Page>;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Highlights & bookmarks" onBack={() => (router.canGoBack() ? router.back() : router.replace('/library'))} />

    <Text style={[styles.subtitle, { color: colors.textVariant }]} numberOfLines={2}>
      {name ?? 'Document'} · {parts.length} {parts.length === 1 ? 'passage' : 'passages'} · {bookmarks.length} {bookmarks.length === 1 ? 'bookmark' : 'bookmarks'}
    </Text>

    <View style={styles.tabs}>
      <TabButton label="Highlights" active={tab === 'highlights'} onPress={() => setTab('highlights')} />
      <TabButton label="Bookmarks" active={tab === 'bookmarks'} onPress={() => setTab('bookmarks')} />
    </View>

    <View style={styles.actions}>
      <ActionButton label="Highlight this passage" icon="marker" onPress={() => void addHighlight()} />
      <ActionButton label="Bookmark this passage" icon="bookmark-plus-outline" onPress={() => void addBookmark()} />
    </View>

    {error && <Notice error message="Could not read this document's saved passages." />}

    {items.length === 0 && <Text style={[styles.empty, { color: colors.textVariant }]}>
      {tab === 'highlights' ? 'No highlights yet. Open a passage and save it here.' : 'No bookmarks yet. Open a passage and bookmark it here.'}
    </Text>}

    {(tab === 'highlights' ? highlights : bookmarks).map((entry) => {
      const locator = 'start' in entry ? entry.start : entry.locator;
      const page = partIndexForLocator(parts, locator) + 1;
      const kind = 'start' in entry ? 'highlight' : 'bookmark';
      return <View key={entry.id} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.cardTop}>
          <Text style={[styles.mono, { color: colors.accent }]} numberOfLines={1}>p. {page}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Remove saved passage" hitSlop={8} onPress={() => setRemoveTarget({ id: entry.id, kind })}>
            <Icon name="delete-outline" size={18} color={colors.textVariant} />
          </Pressable>
        </View>
        <Text style={[styles.excerpt, { color: colors.text, backgroundColor: colors.primaryContainer }]} numberOfLines={5}>{entry.excerpt}</Text>
        <View style={[styles.cardActions, { borderTopColor: colors.outline }]}>
          <Pressable accessibilityRole="button" onPress={() => openPage(locator)} hitSlop={8}>
            <Text style={[styles.link, { color: colors.textVariant }]}>Open page</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => void askAbout(entry.excerpt)} hitSlop={8}>
            <Text style={[styles.link, { color: colors.accent }]}>Ask AI</Text>
          </Pressable>
        </View>
      </View>;
    })}

    <ConfirmDialog visible={removeTarget !== null}
      title={removeTarget ? `Remove ${removeTarget.kind}?` : 'Remove saved passage?'}
      message="This removes the saved passage from this device. It cannot be undone."
      confirmLabel="Remove"
      onCancel={() => setRemoveTarget(null)}
      onConfirm={() => {
        if (removeTarget) {
          if (removeTarget.kind === 'highlight') void workspace.highlights.remove(removeTarget.id).then(refresh);
          else void workspace.bookmarks.remove(removeTarget.id).then(refresh);
        }
        setRemoveTarget(null);
      }} />
  </Page>;
}

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={onPress}
    style={[styles.tab, { borderColor: active ? colors.gold : colors.outline, backgroundColor: active ? colors.primaryContainer : colors.containerLow }]}>
    <Text style={[styles.tabLabel, { color: active ? colors.sealed : colors.textVariant }]}>{label}</Text>
  </Pressable>;
}

function ActionButton({ label, icon, onPress }: { label: string; icon: IconName; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.action, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
    <Icon name={icon} size={16} color={colors.accent} />
    <Text style={[styles.actionLabel, { color: colors.text }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  subtitle: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  action: { flexGrow: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12 },
  actionLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  empty: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, paddingVertical: 8 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  excerpt: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  cardActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 16, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  link: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
});
