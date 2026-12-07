import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Button, Chip, Copy, Dialog, Heading, Notice, Page } from '@/components/atelier';
import { workspace, type BookmarkRow, type HighlightRow } from '@/database/workspace';
import { useDocument } from '@/features/library/useDocument';
import { partIndexForLocator, partStart } from '@/features/library/document-parts';
import { discardOriginalPdf, materializeOriginalPdf } from '@/features/library/original';
import { isPdf } from '@/features/library/formats';
import { useTheme } from '@/theme';
import Pdf from 'react-native-pdf';

export default function DocumentScreen() {
  const { id, locator } = useLocalSearchParams<{ id: string; locator?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { state, partIndex, retry } = useDocument(Number(id), locator === undefined ? undefined : Number(locator));
  const listRef = useRef<FlatList<string>>(null);
  const cited = locator !== undefined;
  const pdf = state.status === 'ready' && isPdf(state.document.mime);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState(false);
  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [highlights, setHighlights] = useState<HighlightRow[]>([]);
  const [highlightsOpen, setHighlightsOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [originalOpen, setOriginalOpen] = useState(false);
  const [originalState, setOriginalState] = useState<{ status: 'loading' | 'ready' | 'error'; uri?: string }>({ status: 'loading' });
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfPages, setPdfPages] = useState(0);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 50 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: Array<{ index?: number }> }) => {
    const index = viewableItems[0]?.index;
    if (typeof index === 'number') setCurrentIndex(index);
  }).current;

  useEffect(() => {
    let active = true;
    const documentId = Number(id);
    if (!Number.isSafeInteger(documentId) || documentId < 1) return;
    void Promise.all([workspace.bookmarks.list(documentId), workspace.highlights.list(documentId)]).then(([savedBookmarks, savedHighlights]) => {
      if (!active) return;
      setBookmarks(savedBookmarks);
      setHighlights(savedHighlights);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [id]);

  useEffect(() => { setCurrentIndex(partIndex); }, [partIndex]);
  useEffect(() => { if (cited) setOriginalOpen(false); }, [cited]);

  useEffect(() => {
    const documentId = Number(id);
    if (!originalOpen || !pdf || !Number.isSafeInteger(documentId) || documentId < 1) return;
    let active = true;
    setOriginalState({ status: 'loading' });
    materializeOriginalPdf(documentId)
      .then((uri) => { if (active) setOriginalState({ status: 'ready', uri }); })
      .catch(() => { if (active) setOriginalState({ status: 'error' }); });
    return () => {
      active = false;
      discardOriginalPdf(documentId);
    };
  }, [originalOpen, pdf, id]);

  async function refreshBookmarks() {
    const documentId = Number(id);
    if (!Number.isSafeInteger(documentId) || documentId < 1) return;
    setBookmarks(await workspace.bookmarks.list(documentId).catch(() => []));
  }

  async function addBookmark() {
    if (state.status !== 'ready') return;
    const documentId = Number(id);
    if (!Number.isSafeInteger(documentId) || documentId < 1) return;
    const index = Math.min(currentIndex, state.document.parts.length - 1);
    const excerpt = (state.document.parts[index] ?? '').trim().slice(0, 240);
    if (!excerpt) return;
    await workspace.bookmarks.add(documentId, partStart(state.document.parts, index), excerpt).catch(() => undefined);
    await refreshBookmarks();
  }

  async function removeBookmark(bookmarkId: number) {
    await workspace.bookmarks.remove(bookmarkId).catch(() => undefined);
    await refreshBookmarks();
  }

  async function refreshHighlights() {
    const documentId = Number(id);
    if (!Number.isSafeInteger(documentId) || documentId < 1) return;
    setHighlights(await workspace.highlights.list(documentId).catch(() => []));
  }

  async function addHighlight() {
    if (state.status !== 'ready') return;
    const documentId = Number(id);
    if (!Number.isSafeInteger(documentId) || documentId < 1) return;
    const index = Math.min(currentIndex, state.document.parts.length - 1);
    const part = state.document.parts[index] ?? '';
    const start = partStart(state.document.parts, index);
    const excerpt = part.trim().slice(0, 240);
    if (!excerpt) return;
    await workspace.highlights.add(documentId, start, start + part.length, excerpt).catch(() => undefined);
    await refreshHighlights();
  }

  async function removeHighlight(highlightId: number) {
    await workspace.highlights.remove(highlightId).catch(() => undefined);
    await refreshHighlights();
  }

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

  return <Page scroll={false}>
    <Button quiet label="← Back to Library" onPress={() => router.canGoBack() ? router.back() : router.replace('/library')} />
    {state.status === 'ready' ? <>
      <Heading title={state.document.name} caption={pdf ? 'PDF · Stored locally' : 'Plain text · Stored locally'} />
      {pdf && !originalOpen && <Chip label="Extracted text, not the original layout" muted />}
      {pdf && originalOpen && <Chip label="Original layout · Rendered on this device" muted />}
      {state.document.revision > 1 && <Chip label={`Revision ${state.document.revision}`} muted />}
      {!cited && <View style={styles.row}>
        <Button quiet label={asking ? 'Opening chat…' : 'Ask about this document'} disabled={asking} onPress={() => void ask()} />
        <Button quiet label="Summarize this document" disabled={asking} onPress={() => void ask('Summarize the key points of this document with citations to the passages you used.')} />
      </View>}
      {askError && <Notice error message="Could not start a chat for this document." />}
      {cited && <Chip label="Showing the passage a citation pointed to" />}
      {pdf && !cited && <Button quiet label={originalOpen ? 'Show extracted text' : 'View original layout'} onPress={() => setOriginalOpen((open) => !open)} />}
      {!(pdf && originalOpen) && <View style={styles.row}>
        <Button quiet label="Bookmark this passage" onPress={() => void addBookmark()} />
        <Button quiet label={`Bookmarks (${bookmarks.length})`} onPress={() => setBookmarksOpen(true)} />
        <Button quiet label="Highlight this passage" onPress={() => void addHighlight()} />
        <Button quiet label={`Highlights (${highlights.length})`} onPress={() => setHighlightsOpen(true)} />
      </View>}
      {pdf && originalOpen ? (
        originalState.status === 'ready' && originalState.uri ? (
          <View style={styles.pdfWrap}>
            <Pdf
              source={{ uri: originalState.uri, cache: false }}
              style={[styles.pdf, { backgroundColor: colors.background }]}
              fitPolicy={0}
              spacing={8}
              onLoadComplete={(pages) => setPdfPages(pages)}
              onPageChanged={(page) => setPdfPage(page)}
              onError={() => setOriginalState({ status: 'error' })}
            />
            {pdfPages > 0 && <Copy muted>Page {pdfPage} of {pdfPages}</Copy>}
          </View>
        ) : originalState.status === 'loading' ? (
          <Notice message="Preparing the original PDF on this device…" />
        ) : <View style={styles.pdfWrap}>
          <Notice error message="The original layout could not be displayed. The extracted text is still available." />
          <Button quiet label="Show extracted text" onPress={() => setOriginalOpen(false)} />
        </View>
      ) : (
      <FlatList ref={listRef} style={styles.list} data={state.document.parts}
        keyExtractor={(_, index) => String(index)}
        initialScrollIndex={cited ? partIndex : undefined}
        onScrollToIndexFailed={(info) => scrollToIndex(info.index)}
        onLayout={() => { if (cited) scrollToIndex(partIndex); }}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        renderItem={({ item, index }) => {
          const start = partStart(state.document.parts, index);
          const end = start + item.length;
          const marked = highlights.some((mark) => mark.start < end && mark.finish > start);
          return <View style={[styles.part, marked && { backgroundColor: colors.tone }, index === partIndex && cited && { borderLeftWidth: 3, borderLeftColor: colors.gold }]}>
            <Copy selectable>{item}</Copy>
          </View>;
        }} />
      )}
    </> : <Notice error={state.status === 'error'} message={state.status === 'loading' ? 'Opening document…' : state.status === 'missing' ? 'This file is not in your library.' : 'Could not open this document.'} />}
    {state.status === 'error' && <Button label="Try again" onPress={retry} />}

    <Dialog visible={bookmarksOpen} title="Bookmarks" onClose={() => setBookmarksOpen(false)}>
      {bookmarks.length === 0 && <Copy muted>No bookmarks yet. Scroll to a passage and tap Bookmark this passage.</Copy>}
      {bookmarks.map((bookmark) => <View key={bookmark.id} style={styles.bookmarkRow}>
        <Pressable accessibilityRole="button" style={styles.bookmarkText} onPress={() => {
          setBookmarksOpen(false);
          if (state.status === 'ready') scrollToIndex(partIndexForLocator(state.document.parts, bookmark.locator));
        }}>
          <Copy numberOfLines={2}>{bookmark.excerpt}</Copy>
        </Pressable>
        <Button quiet danger label="Remove" onPress={() => void removeBookmark(bookmark.id)} />
      </View>)}
      <Button quiet label="Close" onPress={() => setBookmarksOpen(false)} />
    </Dialog>

    <Dialog visible={highlightsOpen} title="Highlights" onClose={() => setHighlightsOpen(false)}>
      {highlights.length === 0 && <Copy muted>No highlights yet. Scroll to a passage and tap Highlight this passage.</Copy>}
      {highlights.map((highlight) => <View key={highlight.id} style={styles.bookmarkRow}>
        <Pressable accessibilityRole="button" style={styles.bookmarkText} onPress={() => {
          setHighlightsOpen(false);
          if (state.status === 'ready') scrollToIndex(partIndexForLocator(state.document.parts, highlight.start));
        }}>
          <Copy numberOfLines={2}>{highlight.excerpt}</Copy>
        </Pressable>
        <Button quiet danger label="Remove" onPress={() => void removeHighlight(highlight.id)} />
      </View>)}
      <Button quiet label="Close" onPress={() => setHighlightsOpen(false)} />
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  pdfWrap: { flex: 1, gap: 8 },
  pdf: { flex: 1, width: '100%' },
  part: { paddingVertical: 8, paddingLeft: 10, gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  bookmarkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 6 },
  bookmarkText: { flex: 1 },
});
