import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ConfirmDialog, Notice, Page, Dialog, MenuRow, EmptyState } from '@/components/atelier';
import { DetailHeader, Icon, IconButton, SearchField, type IconName } from '@/components/shell';
import { useLibrary } from '@/features/library/useLibrary';
import { workspace, type DocumentStatus } from '@/database/workspace';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';
import { useTapGuard } from '@/components/use-tap-guard';

type Filter = 'all' | 'pdf' | 'markdown' | 'text' | 'local';
type Sort = 'recent' | 'name';

const FILTERS: readonly { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pdf', label: 'PDF' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'text', label: 'Text' },
  { value: 'local', label: 'Local-only' },
];

function kindOf(mime: string): string {
  if (mime === 'application/pdf') return 'PDF';
  if (mime === 'text/markdown') return 'Markdown';
  return 'Text';
}

function iconOf(mime: string): IconName {
  if (mime === 'application/pdf') return 'file-pdf-box';
  if (mime === 'text/markdown') return 'language-markdown';
  return 'file-document-outline';
}

export default function AllDocuments() {
  const router = useRouter();
  const { colors } = useTheme();
  const guard = useTapGuard();
  const library = useLibrary('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('recent');
  const [menuFor, setMenuFor] = useState<DocumentStatus | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentStatus | null>(null);

  const documents = library.documents ?? [];
  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    const filtered = documents.filter((document) => {
      if (term && !document.name.toLowerCase().includes(term)) return false;
      if (filter === 'local') return document.localOnly;
      if (filter === 'pdf') return document.mime === 'application/pdf';
      if (filter === 'markdown') return document.mime === 'text/markdown';
      if (filter === 'text') return document.mime === 'text/plain';
      return true;
    });
    return sort === 'name' ? [...filtered].sort((a, b) => a.name.localeCompare(b.name)) : filtered;
  }, [documents, filter, query, sort]);

  return <Page contentStyle={styles.page}>
    <DetailHeader title="All documents" onBack={() => (router.canGoBack() ? router.back() : router.replace('/library'))}
      right={<IconButton name="plus" label="Import documents" onPress={() => router.navigate({ pathname: '/library', params: { import: '1' } })} />} />

    <SearchField value={query} onChangeText={setQuery} placeholder="Filter by title" />

    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {FILTERS.map((item) => {
        const selected = filter === item.value;
        return <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setFilter(item.value)}
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          style={[styles.chip, {
            borderColor: selected ? colors.gold : colors.outline,
            backgroundColor: selected ? colors.primaryContainer : colors.containerLow,
          }]}>
          <Text style={[styles.chipLabel, { color: selected ? colors.sealed : colors.textVariant }]}>{item.label}</Text>
        </Pressable>;
      })}
    </ScrollView>

    <View style={styles.sortRow}>
      <Text style={[styles.mono, { color: colors.textVariant }]}>Showing {visible.length} {visible.length === 1 ? 'document' : 'documents'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Sort by ${sort === 'recent' ? 'name' : 'recent'}`} onPress={() => setSort((value) => value === 'recent' ? 'name' : 'recent')} hitSlop={8} style={styles.sortButton}>
        <Icon name="swap-vertical" size={16} color={colors.accent} />
        <Text style={[styles.chipLabel, { color: colors.accent }]}>{sort === 'recent' ? 'Recent' : 'Name'}</Text>
      </Pressable>
    </View>

    {library.error && <Notice error message="Could not read your documents." />}
    {visible.length === 0
      ? <EmptyState title="No documents" body="Import a PDF, TXT or Markdown file to get started. No AI model is needed." actionLabel="Open Library" onAction={() => router.navigate('/library')} />
      : visible.map((document) => <Pressable key={document.id} accessibilityRole="button" accessibilityLabel={document.name}
        onPress={() => guard(() => router.push({ pathname: '/document/[id]', params: { id: String(document.id) } }))}
        onLongPress={() => setMenuFor(document)} delayLongPress={400}
        style={({ pressed }) => [styles.row, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
        <View style={styles.rowMain}>
          <Icon name={iconOf(document.mime)} size={22} color={colors.accent} />
          <View style={styles.rowText}>
            <View style={styles.nameRow}>
              <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>{document.name}</Text>
              {document.localOnly && <Icon name="lock-outline" size={14} color={colors.sealed} />}
            </View>
            <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={1}>
              {kindOf(document.mime)} · {formatCount(document.chunks, 'passage')}{document.embedded > 0 ? ` · ${document.embedded} embedded` : ''}{document.revision > 1 ? ` · Rev ${document.revision}` : ''}
            </Text>
          </View>
        </View>
        <View style={styles.rowActions}>
          <Icon name={document.chunks === 0 ? 'alert-circle-outline' : 'check-circle-outline'} size={18}
            color={document.chunks === 0 ? colors.warning : colors.sealed} />
          <Pressable accessibilityRole="button" accessibilityLabel={`More options for ${document.name}`} hitSlop={8}
            onPress={() => setMenuFor(document)} style={styles.moreButton}>
            <Icon name="dots-vertical" size={18} color={colors.textVariant} />
          </Pressable>
        </View>
      </Pressable>)}
    <Dialog visible={menuFor !== null} title={menuFor?.name ?? 'Document'} onClose={() => setMenuFor(null)}>
      {menuFor && <>
        <MenuRow label="Open document" onPress={() => {
          const { id } = menuFor;
          setMenuFor(null);
          router.push({ pathname: '/document/[id]', params: { id: String(id) } });
        }} />
        <MenuRow label="Details & indexing" onPress={() => {
          const { id } = menuFor;
          setMenuFor(null);
          router.push({ pathname: '/document-details', params: { id: String(id) } });
        }} />
        <MenuRow label={menuFor.localOnly ? 'Allow in approved remote requests' : 'Mark as private (never sent anywhere)'}
          onPress={() => { void library.toggleLocalOnly(menuFor.id, !menuFor.localOnly); setMenuFor(null); }} />
        <MenuRow label="Reindex" description="Rebuild keyword and semantic indexes." onPress={() => { void library.reindex(menuFor.id); setMenuFor(null); }} />
        <MenuRow label="Delete document" danger description="Removes the document everywhere."
          onPress={() => { setDeleteTarget(menuFor); setMenuFor(null); }} />
      </>}
      <Pressable accessibilityRole="button" onPress={() => setMenuFor(null)} style={styles.closeRow}>
        <Text style={[styles.chipLabel, { color: colors.textVariant }]}>Close</Text>
      </Pressable>
    </Dialog>

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete document?"
      message={deleteTarget ? `${deleteTarget.name} is removed everywhere, including collections and chat references.` : ''}
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void library.remove(deleteTarget.id);
        setDeleteTarget(null);
      }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  chips: { gap: 8, paddingBottom: 2 },
  chip: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  chipLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  sortRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sortButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 8 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  name: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1, flexShrink: 1 },
  rowActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  moreButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  closeRow: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
