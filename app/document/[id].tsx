import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, Copy, Dialog, Notice, Page } from '@/components/atelier';
import { FloatingAction, Icon, type IconName } from '@/components/shell';
import { workspace, type BookmarkRow, type HighlightRow } from '@/database/workspace';
import { useDocument } from '@/features/library/useDocument';
import { partStart, stripPageMarkers } from '@/features/library/document-parts';
import { discardOriginalPdf, materializeOriginalPdf } from '@/features/library/original';
import { isPdf, pageForLocator } from '@/features/library/formats';
import { useTheme } from '@/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Pdf from 'react-native-pdf';

const TOOLBAR_HEIGHT = 64;
const FAB_GAP = 20;

export default function DocumentScreen() {
  const { id, locator, end, revision, citation } = useLocalSearchParams<{ id: string; locator?: string; end?: string; revision?: string; citation?: string }>();
  const router = useRouter();
  const { colors, dark, fontScale } = useTheme();
  const insets = useSafeAreaInsets();
  const revisionNumber = revision === undefined ? undefined : Number(revision);
  const citedRevision = revisionNumber !== undefined && Number.isSafeInteger(revisionNumber) && revisionNumber > 0 ? revisionNumber : undefined;
  const locatorNumber = locator === undefined ? undefined : Number(locator);
  const citedStart = locatorNumber !== undefined && Number.isSafeInteger(locatorNumber) && locatorNumber >= 0 ? locatorNumber : undefined;
  const endNumber = end === undefined ? undefined : Number(end);
  const citedEnd = endNumber !== undefined && Number.isSafeInteger(endNumber) && endNumber > (citedStart ?? -1) ? endNumber : undefined;
  const { state, partIndex, retry } = useDocument(Number(id), citedStart, citedRevision);
  const listRef = useRef<FlatList<string>>(null);
  const cited = citedStart !== undefined;
  const fromCitation = citation === '1';
  const historical = state.status === 'ready' && state.document.revision !== state.document.currentRevision;
  const pdf = state.status === 'ready' && isPdf(state.document.mime);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState(false);
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const [highlights, setHighlights] = useState<HighlightRow[]>([]);
  const [pagesOpen, setPagesOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [originalOpen, setOriginalOpen] = useState(false);
  const [originalState, setOriginalState] = useState<{ status: 'loading' | 'ready' | 'error'; uri?: string }>({ status: 'loading' });
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfPages, setPdfPages] = useState(0);
  const [largeText, setLargeText] = useState(false);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: Array<{ index?: number }> }) => {
    const index = viewableItems[0]?.index;
    if (typeof index === 'number') setCurrentIndex(index);
  }).current;

  useFocusEffect(useCallback(() => {
    let active = true;
    const documentId = Number(id);
    if (!Number.isSafeInteger(documentId) || documentId < 1) return;
    void Promise.all([workspace.bookmarks.list(documentId), workspace.highlights.list(documentId)]).then(([savedBookmarks, savedHighlights]) => {
      if (!active) return;
      setBookmarks(savedBookmarks);
      setHighlights(savedHighlights);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [id]));

  useEffect(() => { setCurrentIndex(partIndex); }, [partIndex]);
  useEffect(() => { if (cited) setOriginalOpen(false); }, [cited]);

  useEffect(() => {
    const documentId = Number(id);
    if (!originalOpen || !pdf || !Number.isSafeInteger(documentId) || documentId < 1 || state.status !== 'ready') return;
    let active = true;
    const documentRevision = state.document.revision;
    setOriginalState({ status: 'loading' });
    materializeOriginalPdf(documentId, documentRevision)
      .then((uri) => {
        if (active) setOriginalState({ status: 'ready', uri });
        else discardOriginalPdf(documentId, documentRevision);
      })
      .catch(() => { if (active) setOriginalState({ status: 'error' }); });
    return () => {
      active = false;
      discardOriginalPdf(documentId, documentRevision);
    };
  }, [originalOpen, pdf, id, state]);

  useEffect(() => {
    if (state.status === 'ready') setPdfPage(state.document.page);
  }, [state]);

  async function ask(draft?: string) {
    if (asking || state.status !== 'ready') return;
    const documentId = Number(id);
    if (!Number.isSafeInteger(documentId) || documentId < 1) return;
    setAsking(true);
    setAskError(false);
    try {
      const chatId = await workspace.chats.create({ title: `${draft ? 'Summary of' : 'About'} ${state.document.name.slice(0, 52)}`, mode: 'documents' });
      await workspace.chats.setScope(chatId, [documentId], []);
      const query = draft ? `?mode=documents&draft=${encodeURIComponent(draft)}` : '?mode=documents';
      router.push(`/chat/${chatId}${query}`);
    } catch {
      setAskError(true);
    } finally {
      setAsking(false);
    }
  }

  const scrollToIndex = (index: number) => {
    const attempt = (remaining: number) => {
      if (remaining <= 0) return;
      try {
        listRef.current?.scrollToIndex({ index, animated: false, viewPosition: 0 });
      } catch {
        setTimeout(() => attempt(remaining - 1), 120);
      }
    };
    attempt(3);
  };

  const parts = state.status === 'ready' ? state.document.parts : [];
  const matches = searchQuery.trim()
    ? parts.map((text, index) => ({ text, index })).filter((entry) => entry.text.toLowerCase().includes(searchQuery.trim().toLowerCase())).slice(0, 40)
    : [];
  const currentPage = state.status === 'ready' ? pageForLocator(state.document.body, partStart(parts, currentIndex)) : 1;
  const pageLabel = pdf && originalOpen
    ? `Page ${pdfPage}${pdfPages > 0 ? ` of ${pdfPages}` : ''}`
    : `Passage ${Math.min(currentIndex + 1, Math.max(parts.length, 1))} of ${parts.length}${pdf ? ` · p. ${currentPage}` : ''}`;

  return <Page scroll={false} contentStyle={styles.root}
    overlay={state.status === 'ready' && !cited && !historical ? <FloatingAction label="Ask about this page" icon="creation" iconOnly onPress={() => void ask()} disabled={asking} bottomOffset={insets.bottom + TOOLBAR_HEIGHT + FAB_GAP} /> : undefined}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/library'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <View style={styles.headerMain}>
        <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>
          {state.status === 'ready' ? state.document.name : 'Document'}
        </Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>
          {state.status === 'ready' ? `${pageLabel}${state.document.revision > 1 || state.document.revision !== state.document.currentRevision ? ` · Revision ${state.document.revision}` : ''}` : 'Opening…'}
        </Text>
      </View>
      {state.status === 'ready' && <Pressable accessibilityRole="button" accessibilityLabel="Search in document" onPress={() => setSearchOpen(true)} style={styles.headerIcon}>
        <Icon name="magnify" size={20} color={colors.textVariant} />
      </Pressable>}
    </View>

    {askError && <Notice error message="Could not start a chat for this document." />}
    {state.status === 'ready' ? <>
      {cited && <View style={[styles.cited, { borderColor: colors.gold, backgroundColor: colors.primaryContainer }]}>
        <Icon name="link-variant" size={14} color={colors.sealed} />
        <Text style={[styles.citedText, { color: colors.sealed }]}>{fromCitation ? 'Showing the passage this citation pointed to' : 'Showing the matching passage'}{state.document.revision > 1 || historical ? ` · Revision ${state.document.revision}` : ''}</Text>
      </View>}
      {historical && <Notice message={`Viewing revision ${state.document.revision}; the current revision is ${state.document.currentRevision}.`} />}

      {pdf && originalOpen ? (
        originalState.status === 'ready' && originalState.uri ? (
          <View style={styles.pdfWrap}>
            <Pdf source={{ uri: originalState.uri, cache: false }} style={[styles.pdf, { backgroundColor: colors.background }]}
              page={pdfPage} fitPolicy={0} spacing={8}
              onLoadComplete={(pages) => setPdfPages(pages)}
              onPageChanged={(page) => setPdfPage(page)}
              onError={() => setOriginalState({ status: 'error' })} />
          </View>
        ) : originalState.status === 'loading' ? <Notice message="Preparing the original PDF on this device…" /> : <View style={styles.pdfWrap}>
          <Notice error message="The original layout could not be displayed. The extracted text is still available." />
          <Button quiet label="Show extracted text" onPress={() => setOriginalOpen(false)} />
        </View>
      ) : <FlatList ref={listRef} style={styles.list} data={parts}
        keyExtractor={(_, index) => String(index)}
        initialScrollIndex={cited ? partIndex : undefined}
        onScrollToIndexFailed={(info) => scrollToIndex(info.index)}
        onLayout={() => { if (cited) scrollToIndex(partIndex); }}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        contentContainerStyle={styles.paperList}
        renderItem={({ item, index }) => {
          const start = partStart(parts, index);
          const end = start + item.length;
          const startPage = pdf ? pageForLocator(state.document.body, start) : 1;
          const endPage = pdf ? pageForLocator(state.document.body, Math.max(start, end - 1)) : 1;
          const marked = highlights.some((mark) => mark.start < end && mark.finish > start);
          const isCited = index === partIndex && cited;
          const highlightStart = isCited && citedStart !== undefined ? Math.max(0, Math.min(item.length, citedStart - start)) : -1;
          const highlightEnd = isCited && citedEnd !== undefined ? Math.max(0, Math.min(item.length, citedEnd - start)) : -1;
          const display = stripPageMarkers(item);
          const displayStart = highlightStart >= 0 ? display.map[highlightStart] ?? 0 : -1;
          const displayEnd = highlightEnd >= 0 ? display.map[highlightEnd] ?? display.text.length : -1;
          const hasSpan = displayStart >= 0 && displayEnd > displayStart;
          return <View style={[styles.paper, {
            borderColor: isCited ? colors.gold : colors.outline,
            backgroundColor: marked ? colors.tone : colors.containerLow,
            borderLeftWidth: isCited ? 3 : 1,
          }]}>
            <View style={[styles.paperTop, { borderBottomColor: colors.outline }]}>
              <Text style={[styles.mono, { color: colors.textVariant }]}>PASSAGE {index + 1}</Text>
              <Text style={[styles.mono, { color: colors.textVariant }]}>{pdf ? `pp. ${startPage}–${endPage}` : `${item.length} chars`}</Text>
            </View>
            <Text selectable style={[styles.paperBody, {
              color: colors.text,
              fontSize: Math.round((largeText ? 18 : 16) * fontScale),
              lineHeight: Math.round((largeText ? 29 : 25) * fontScale),
            }]}>
              {hasSpan ? <>
                {display.text.slice(0, displayStart)}
                <Text style={{ backgroundColor: colors.primaryContainer, color: colors.text }}>{display.text.slice(displayStart, displayEnd)}</Text>
                {display.text.slice(displayEnd)}
              </> : display.text}
            </Text>
          </View>;
        }} />}
    </> : <View style={styles.pad}><Notice error={state.status === 'error'} message={state.status === 'loading' ? 'Opening document…' : state.status === 'missing' ? 'This file is not in your library.' : 'Could not open this document.'} />
      {state.status === 'error' && <Button label="Try again" onPress={retry} />}
      {state.status === 'missing' && <Button label="Back to Library" onPress={() => router.replace('/library')} />}</View>}

    {state.status === 'ready' && <View style={[styles.toolbar, { borderTopColor: colors.outline, backgroundColor: colors.containerHigh }]}>
      <ToolbarButton icon="view-grid-outline" label="Pages" active={pagesOpen} onPress={() => setPagesOpen(true)} />
      <ToolbarButton icon={bookmarks.length + highlights.length > 0 ? 'bookmark' : 'bookmark-outline'} label="Saved"
        active={bookmarks.length + highlights.length > 0}
        onPress={() => router.push(`/document-bookmarks?id=${id}&index=${currentIndex}`)} />
      <ToolbarButton icon="format-text" label="Text" active={largeText} onPress={() => setLargeText((value) => !value)} />
    </View>}

    <Dialog visible={pagesOpen} title="Document pages" onClose={() => setPagesOpen(false)}>
      <Button quiet label="Summarize this document" onPress={() => { setPagesOpen(false); router.push(`/docsummary?id=${id}`); }} />
      {pdf && !cited && <Button quiet label={originalOpen ? 'Show extracted text' : 'View original layout'} onPress={() => { setOriginalOpen((open) => !open); setPagesOpen(false); }} />}
      <ScrollView style={styles.pagesList}>
        {parts.map((text, index) => <Pressable key={index} accessibilityRole="button" onPress={() => {
          setPagesOpen(false);
          setOriginalOpen(false);
          scrollToIndex(index);
        }} style={({ pressed }) => [styles.pageRow, { borderBottomColor: colors.outline, opacity: pressed ? 0.65 : 1 }]}>
          <Text style={[styles.mono, { color: colors.accent, width: 40 }]}>{index + 1}</Text>
          <Text numberOfLines={2} style={[styles.pageExcerpt, { color: colors.textVariant }]}>{text.trim().slice(0, 120) || 'Empty passage'}</Text>
        </Pressable>)}
      </ScrollView>
      <Button quiet label="Close" onPress={() => setPagesOpen(false)} />
    </Dialog>

    <Dialog visible={searchOpen} title="Search in document" onClose={() => setSearchOpen(false)}>
      <TextInput value={searchQuery} onChangeText={setSearchQuery} placeholder="Search this document" placeholderTextColor={colors.textMuted}
        accessibilityLabel="Search this document" autoCorrect={false}
        style={[styles.searchInput, { color: colors.text, borderColor: colors.outline, backgroundColor: colors.containerLow }]} />
      <ScrollView style={styles.pagesList}>
        {searchQuery.trim().length > 0 && matches.length === 0 && <Copy muted>No matching passages.</Copy>}
        {matches.map((match) => <Pressable key={match.index} accessibilityRole="button" onPress={() => {
          setSearchOpen(false);
          setOriginalOpen(false);
          scrollToIndex(match.index);
        }} style={({ pressed }) => [styles.pageRow, { borderBottomColor: colors.outline, opacity: pressed ? 0.65 : 1 }]}>
          <Text style={[styles.mono, { color: colors.accent, width: 40 }]}>{match.index + 1}</Text>
          <Text numberOfLines={2} style={[styles.pageExcerpt, { color: colors.textVariant }]}>{match.text.trim().slice(0, 120)}</Text>
        </Pressable>)}
      </ScrollView>
      <Button quiet label="Close" onPress={() => { setSearchOpen(false); setSearchQuery(''); }} />
    </Dialog>

  </Page>;
}

function ToolbarButton({ icon, label, active, onPress }: { icon: IconName; label: string; active: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  const color = active ? colors.accent : colors.textVariant;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.toolbarButton}>
    <Icon name={icon} size={20} color={color} />
    <Text style={[styles.toolbarLabel, { color }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 0, gap: 0 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerMain: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  cited: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, marginHorizontal: 20, marginTop: 12 },
  citedText: { fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 16, flexShrink: 1 },
  pad: { padding: 20, gap: 12 },
  list: { flex: 1 },
  paperList: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 152, gap: 16 },
  paper: { borderWidth: 1, borderRadius: 20, padding: 24, gap: 16 },
  paperTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 8 },
  paperBody: { fontFamily: 'Manrope_400Regular' },
  pdfWrap: { flex: 1, padding: 20, paddingBottom: 152, gap: 8 },
  pdf: { flex: 1, width: '100%' },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, paddingHorizontal: 24 },
  toolbarButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12 },
  toolbarLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  pagesList: { maxHeight: 320 },
  pageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  pageExcerpt: { flex: 1, fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  searchInput: { minHeight: 48, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, fontFamily: 'Manrope_400Regular', fontSize: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
