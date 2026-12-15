import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button, Card, Chip, ConfirmDialog, Copy, Dialog, EmptyState, Field, MenuRow, Notice, Page, Progress } from '@/components/atelier';
import { CollectionTile, Icon, IconButton, PreviewRow, SearchField, SectionRow, SoftChip, Toggle, WorkspaceHeader } from '@/components/shell';
import { useLibrary, type ImportItem } from '@/features/library/useLibrary';
import { useTheme } from '@/theme';
import { formatCount } from '@/format';
import type { DocumentStatus } from '@/database/workspace';

const COLLECTION_ICONS = ['school-outline', 'briefcase-outline', 'bookmark-outline', 'file-document-outline'] as const;

function kindOf(mime: string): string {
  if (mime === 'application/pdf') return 'PDF';
  if (mime === 'text/markdown') return 'Markdown';
  return 'Text';
}

function iconOf(mime: string): 'file-pdf-box' | 'language-markdown' | 'file-document-outline' {
  if (mime === 'application/pdf') return 'file-pdf-box';
  if (mime === 'text/markdown') return 'language-markdown';
  return 'file-document-outline';
}

function reviewMeta(item: ImportItem): string {
  switch (item.status) {
    case 'ready': return item.replaces !== undefined
      ? `Updates revision ${item.replaces} of an existing file`
      : item.passages ? formatCount(item.passages, 'passage') : 'Ready to import';
    case 'importing': return 'Importing…';
    case 'imported': return item.passages ? `Imported · ${formatCount(item.passages, 'passage')}` : 'Imported';
    case 'duplicate': return 'Already in your library';
    case 'failed': return item.error ?? 'Could not import this file';
  }
}

function reviewIcon(item: ImportItem): 'file-document-outline' | 'clock-outline' | 'check-circle-outline' | 'content-copy' | 'alert-circle-outline' {
  switch (item.status) {
    case 'ready': return 'file-document-outline';
    case 'importing': return 'clock-outline';
    case 'imported': return 'check-circle-outline';
    case 'duplicate': return 'content-copy';
    case 'failed': return 'alert-circle-outline';
  }
}

export default function Library() {
  const router = useRouter();
  const params = useLocalSearchParams<{ import?: string }>();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [compact, setCompact] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<DocumentStatus | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DocumentStatus | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [collectionName, setCollectionName] = useState('');
  const [collectionPrivate, setCollectionPrivate] = useState(false);
  const [targetCollection, setTargetCollection] = useState<number | null>(null);
  const library = useLibrary(query);

  useEffect(() => {
    if (params.import === '1') setAddOpen(true);
  }, [params.import]);
  const searching = query.trim().length > 0;

  const documents = library.documents ?? [];
  const collections = library.collections ?? [];
  const tileWidth = compact ? (width - 40 - 12) / 2 : width - 40;
  const visibleDocuments = documents.slice(0, 4);
  const pendingItems = library.pending ?? [];
  const hasReadyImport = pendingItems.some((item) => item.status === 'ready');

  return <Page tabs contentStyle={styles.content}>
    <WorkspaceHeader title="Library"
      subtitle={`${formatCount(documents.length, 'document')} · ${formatCount(collections.length, 'collection')}`}
      right={<View style={styles.headerActions}>
        <IconButton name="plus" label="Import or scan" onPress={() => setAddOpen(true)} />
        <IconButton name={compact ? 'view-agenda-outline' : 'view-grid-outline'} label="Toggle grid or list view" onPress={() => setCompact((value) => !value)} />
      </View>} />

    <SearchField value={query} onChangeText={setQuery} placeholder="Search library"
      trailing={<SoftChip label="No AI needed" />} />

    {library.importState.message && <Notice message={library.importState.message} error={library.importState.error} />}
    {library.error && <><Notice error message="Could not read your library." /><Button label="Try again" quiet onPress={() => void library.refresh()} /></>}

    {searching && <>
      {library.searchResults === null && <Notice message="Searching your library…" />}
      {library.searchResults?.length === 0 && <Notice message="No matches. Try different words." />}
      {library.searchResults?.map((row) => <PreviewRow key={row.id} icon="file-document-outline" title={row.name}
        subtitle={row.excerpt?.slice(0, 90) || 'Document'}
        onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(row.id) } })} />)}
    </>}

    {!searching && <>
      <View style={styles.section}>
        <SectionRow title="Collections" actionLabel="New collection" onAction={() => setCreateOpen(true)} />
        {collections.length === 0
          ? <CollectionTile icon="folder-outline" name="No collections yet" meta="Create one to group documents" localOnly={false} width={width - 40} onPress={() => setCreateOpen(true)} />
          : <View style={styles.grid}>
            {collections.map((collection, index) => <CollectionTile key={collection.id}
              icon={COLLECTION_ICONS[index % COLLECTION_ICONS.length] ?? 'folder-outline'}
              name={collection.name} meta={formatCount(collection.documents, 'doc')} localOnly={collection.localOnly}
              width={tileWidth} onPress={() => router.push({ pathname: '/collection/[id]', params: { id: String(collection.id) } })} />)}
          </View>}
      </View>

      <View style={styles.section}>
        <SectionRow title="Recently added" actionLabel="All documents" onAction={() => router.push('/documents')} />
        {library.indexing && <View style={[styles.indexing, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
          <Copy variant="mono" muted>Indexing for semantic search…</Copy>
          <Progress value={library.indexing.done} total={library.indexing.total} />
          <Button quiet label="Cancel indexing" onPress={library.cancelIndexing} />
        </View>}
        {documents.length === 0
          ? <EmptyState title="Your library is empty" body="Import a PDF, TXT or Markdown file to get started. No AI model is needed."
            actionLabel="Import a file" onAction={() => setAddOpen(true)} />
          : visibleDocuments.map((document) => <Pressable key={document.id} accessibilityRole="button" accessibilityLabel={document.name}
            onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(document.id) } })}
            onLongPress={() => setMenuFor(document)} delayLongPress={400}>
            <PreviewRow icon={iconOf(document.mime)} title={document.name}
              subtitle={`${kindOf(document.mime)} · ${document.chunks === 0 ? 'Not indexed' : document.chunks > document.embedded ? 'Keyword ready' : 'Keyword + semantic'}`}
              trailingNode={<View style={styles.docTrailing}>
                <Icon name={document.chunks === 0 ? 'alert-circle-outline' : 'check-circle-outline'} size={18}
                  color={document.chunks === 0 ? colors.warning : colors.sealed} />
                <Pressable accessibilityRole="button" accessibilityLabel={`Actions for ${document.name}`}
                  onPress={() => setMenuFor(document)} style={styles.docMenu}>
                  <Icon name="dots-horizontal" size={18} color={colors.textVariant} />
                </Pressable>
              </View>} />
          </Pressable>)}
      </View>

    </>}

    <Dialog visible={addOpen} title="Add to library" onClose={() => setAddOpen(false)}>
      <MenuRow label="Import files" description="Choose one or more PDF, TXT or Markdown files from this device."
        onPress={() => { setAddOpen(false); void library.pickForReview(); }} />
      <MenuRow label="Scan with camera" description="Photograph a page and recognise its text on this device."
        onPress={() => { setAddOpen(false); router.push('/ocr'); }} />
      <MenuRow label="New collection" description="Group related documents together."
        onPress={() => { setAddOpen(false); setCreateOpen(true); }} />
    </Dialog>

    <Dialog visible={menuFor !== null} title={menuFor?.name ?? 'Document'} onClose={() => setMenuFor(null)}>
      {menuFor && <>
        <Copy variant="mono" muted>
          {kindOf(menuFor.mime)} · Revision {menuFor.revision} · {formatCount(menuFor.chunks, 'passage')} · {menuFor.embedded} embedded
        </Copy>
        <MenuRow label="Details & indexing" onPress={() => {
          const target = menuFor;
          setMenuFor(null);
          router.push({ pathname: '/document-details', params: { id: String(target.id) } });
        }} />
        <MenuRow label="Revision history" description="Compare or restore earlier imports."
          onPress={() => { const target = menuFor; setMenuFor(null); router.push(`/document-revisions?id=${target.id}`); }} />
        <MenuRow label={menuFor.localOnly ? 'Allow in approved remote requests' : 'Mark as private (never sent anywhere)'}
          onPress={() => { void library.toggleLocalOnly(menuFor.id, !menuFor.localOnly); setMenuFor(null); }} />
        <MenuRow label="Reindex" description="Rebuild keyword and semantic indexes." onPress={() => { void library.reindex(menuFor.id); setMenuFor(null); }} />
        <MenuRow label="Delete document" danger description="Removes the document and its index everywhere. Existing chat answers keep the passages they quoted."
          onPress={() => {
            const target = menuFor;
            setMenuFor(null);
            setDeleteTarget(target);
          }} />
      </>}
    </Dialog>

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete document?"
      message={deleteTarget ? `${deleteTarget.name} and its index are removed everywhere, including collections. Existing chat answers keep the passages they quoted.` : ''}
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void library.remove(deleteTarget.id);
        setDeleteTarget(null);
      }} />

    <Dialog visible={library.pending !== null} title={`Review ${formatCount(pendingItems.length, 'import')}`}
      onClose={() => { setTargetCollection(null); library.cancelImport(); }}>
      {library.pending && <>
        <Copy muted>Exact duplicates are skipped. A file whose name already exists updates that document as a new revision; remove it from this review to skip the update. Private imports are excluded from every approved remote request.</Copy>
        <ScrollView style={styles.reviewList} keyboardShouldPersistTaps="handled">
          {pendingItems.map((item) => <View key={item.key} style={[styles.reviewRow, { borderColor: colors.outline }]}>
            <Icon name={reviewIcon(item)} size={18}
              color={item.status === 'imported' ? colors.sealed : item.status === 'failed' ? colors.error : item.status === 'importing' ? colors.warning : colors.textVariant} />
            <View style={styles.reviewMain}>
              <Text numberOfLines={1} style={[styles.reviewName, { color: colors.text }]}>{item.name}</Text>
              <Text numberOfLines={2} style={[styles.reviewMeta, { color: item.status === 'failed' ? colors.error : colors.textVariant }]}>{reviewMeta(item)}</Text>
            </View>
            {item.status === 'ready' && <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${item.name}`} onPress={() => library.removePending(item.key)} hitSlop={8}>
              <Icon name="close" size={18} color={colors.textVariant} />
            </Pressable>}
          </View>)}
        </ScrollView>

        {collections.length > 0 && <>
          <Text style={[styles.sectionLabel, { color: colors.textVariant }]}>Add to collection (optional)</Text>
          <View style={styles.chipRow}>
            <Chip label="No collection" selected={targetCollection === null} onPress={() => setTargetCollection(null)} />
            {collections.map((collection) => <Chip key={collection.id} label={collection.name} selected={targetCollection === collection.id} onPress={() => setTargetCollection(collection.id)} />)}
          </View>
        </>}

        <Button label={library.importState.busy ? 'Importing…' : 'Import'} disabled={library.importState.busy || !hasReadyImport}
          onPress={() => void library.confirmImport(false, targetCollection ?? undefined)} />
        <Button quiet label="Import as private" disabled={library.importState.busy || !hasReadyImport}
          onPress={() => void library.confirmImport(true, targetCollection ?? undefined)} />
        <Button quiet label={library.importState.busy ? 'Please wait…' : 'Done'} onPress={() => { setTargetCollection(null); library.cancelImport(); }} />
      </>}
    </Dialog>

    <Dialog visible={createOpen} title="New collection" onClose={() => setCreateOpen(false)}>
      <Field label="Name" value={collectionName} onChangeText={setCollectionName} placeholder="e.g. Research notes" autoCapitalize="sentences" />
      <View style={styles.toggleRow}>
        <View style={styles.toggleMain}>
          <Copy variant="label">Private collection</Copy>
          <Copy variant="labelSm" muted>Its documents stay excluded from every approved remote request.</Copy>
        </View>
        <Toggle value={collectionPrivate} onChange={setCollectionPrivate} label="Private collection" />
      </View>
      <Button label="Create" disabled={!collectionName.trim()} onPress={() => {
        void library.createCollection(collectionName, collectionPrivate);
        setCollectionName('');
        setCollectionPrivate(false);
        setCreateOpen(false);
      }} />
      <Button quiet label="Cancel" onPress={() => { setCollectionName(''); setCollectionPrivate(false); setCreateOpen(false); }} />
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, paddingBottom: 120, gap: 24 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  section: { gap: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  indexing: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 48 },
  toggleMain: { flex: 1, minWidth: 0, gap: 2 },
  docTrailing: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  docMenu: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  reviewList: { maxHeight: 280 },
  reviewRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
  reviewMain: { flex: 1, minWidth: 0, gap: 2 },
  reviewName: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  reviewMeta: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  sectionLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, lineHeight: 14, letterSpacing: 0.4, textTransform: 'uppercase', marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
