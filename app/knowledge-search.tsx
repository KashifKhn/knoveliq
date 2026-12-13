import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, SearchField, Tag } from '@/components/shell';
import { workspace } from '@/database/workspace';
import { keywordQuery } from '@/features/library/text';
import { useTheme } from '@/theme';

type Match = { chunkId: number; documentId: number; documentName: string; revision: number; locator: number; text: string };
type Filter = 'all' | 'pdf' | 'markdown' | 'text';

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pdf', label: 'PDF' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'text', label: 'Text' },
];

export default function KnowledgeSearch() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [matches, setMatches] = useState<Match[]>([]);
  const [mimes, setMimes] = useState<Map<number, string>>(new Map());
  const [filter, setFilter] = useState<Filter>('all');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    void workspace.documents.listWithStatus('').then((rows) => setMimes(new Map(rows.map((row) => [row.id, row.mime])))).catch(() => undefined);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    const match = keywordQuery(trimmed);
    if (!trimmed || !match) {
      setMatches([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = setTimeout(() => {
      void workspace.chunks.keywordSearch(match, []).then((rows) => {
        setMatches(rows);
        setError(false);
      }).catch(() => setError(true)).finally(() => setSearching(false));
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  const visible = useMemo(() => matches.filter((match) => {
    if (filter === 'all') return true;
    const mime = mimes.get(match.documentId);
    return filter === 'pdf' ? mime === 'application/pdf' : filter === 'markdown' ? mime === 'text/markdown' : mime === 'text/plain';
  }), [filter, matches, mimes]);

  const groups = useMemo(() => {
    const map = new Map<number, { name: string; items: Match[] }>();
    for (const match of visible) {
      const group = map.get(match.documentId) ?? { name: match.documentName, items: [] };
      group.items.push(match);
      map.set(match.documentId, group);
    }
    return Array.from(map.entries());
  }, [visible]);

  async function ask() {
    const ids = Array.from(new Set(visible.map((match) => match.documentId)));
    if (ids.length === 0) return;
    const trimmed = query.trim();
    const chatId = await workspace.chats.create({ title: `Search · ${trimmed}`.slice(0, 56), mode: 'documents' }).catch(() => null);
    if (!chatId) return;
    await workspace.chats.setScope(chatId, ids, []).catch(() => undefined);
    router.push(`/chat/${chatId}?mode=documents&draft=${encodeURIComponent(`Using my library, answer: "${trimmed}". Cite the passages you rely on.`)}`);
  }

  return <Page contentStyle={styles.page}
    overlay={visible.length > 0 ? <View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      <Button label={`Ask AI about ${visible.length === 1 ? 'this match' : 'these matches'}`} onPress={() => void ask()} />
    </View> : undefined}>
    <DetailHeader title="Knowledge search" onBack={() => router.canGoBack() ? router.back() : router.replace('/library')}
      right={<Tag label="No AI" />} />

    <SearchField value={query} onChangeText={setQuery} placeholder="Search your knowledge" />

    <View style={styles.chips}>
      {FILTERS.map((item) => {
        const selected = filter === item.value;
        return <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setFilter(item.value)}
          style={[styles.chip, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: selected ? colors.primaryContainer : colors.containerLow }]}>
          <Text style={[styles.chipLabel, { color: selected ? colors.sealed : colors.textVariant }]}>{item.label}</Text>
        </Pressable>;
      })}
    </View>

    {!query.trim() && <View style={[styles.empty, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>Search without a model</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Keyword search runs against the local index and works fully offline.</Text>
    </View>}

    {searching && <Notice message="Searching your library…" />}
    {error && <Notice error message="Could not search the local index." />}
    {!searching && query.trim() && !error && visible.length === 0 && <Notice message="No matches. Try different words." />}

    {groups.map(([documentId, group]) => <View key={documentId} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={[styles.cardTop, { borderBottomColor: colors.outline }]}>
        <View style={styles.cardName}>
          <Icon name={mimes.get(documentId) === 'application/pdf' ? 'file-pdf-box' : 'file-document-outline'} size={18} color={colors.accent} />
          <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{group.name}</Text>
        </View>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{group.items.length} {group.items.length === 1 ? 'match' : 'matches'}</Text>
      </View>
      {group.items.slice(0, 3).map((match) => <Pressable key={match.chunkId} accessibilityRole="button"
        onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(match.documentId), locator: String(match.locator), revision: String(match.revision) } })}
        style={({ pressed }) => [styles.match, { opacity: pressed ? 0.7 : 1 }]}>
        <Text style={[styles.mono, { color: colors.accent }]}>Passage</Text>
        <Text style={[styles.body, { color: colors.textVariant }]} numberOfLines={3}>{match.text.trim()}</Text>
      </Pressable>)}
    </View>)}
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 120, gap: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  chipLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  empty: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 6 },
  emptyTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 8 },
  cardName: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24, flexShrink: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  match: { gap: 2, paddingVertical: 4 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
