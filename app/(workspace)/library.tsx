import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button, Card, Chip, Copy, Dialog, EmptyState, Field, MenuRow, Notice, Page, Progress, ScreenHeader, Segmented } from '@/components/atelier';
import { useLibrary } from '@/features/library/useLibrary';
import { useTheme } from '@/theme';
import { formatCount } from '@/format';
import type { DocumentStatus } from '@/database/workspace';

export default function Library() {
  const router = useRouter();
  const { colors, fontScale } = useTheme();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'documents' | 'collections'>('documents');
  const [menuFor, setMenuFor] = useState<DocumentStatus | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [collectionName, setCollectionName] = useState('');
  const library = useLibrary(query);
  const searching = query.trim().length > 0;

  return <Page tabs>
    <ScreenHeader title="Library" subtitle="Import, search and organise your knowledge." />
    <TextInput value={query} onChangeText={setQuery} maxLength={256} placeholder="Search your knowledge" accessibilityLabel="Search Library"
      placeholderTextColor={colors.muted} autoCorrect={false} returnKeyType="search"
      style={[styles.search, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card, fontSize: Math.round(15 * fontScale), lineHeight: Math.round(22 * fontScale) }]} />
    <Copy variant="mono" muted>Keyword search · No AI needed</Copy>
    <Segmented options={[{ value: 'documents', label: 'Documents' }, { value: 'collections', label: 'Collections' }]}
      value={tab} onChange={(value) => setTab(value === 'collections' ? 'collections' : 'documents')} />

    {library.importState.message && <Notice message={library.importState.message} error={library.importState.error} />}
    {library.error && <><Notice error message="Could not read your library." /><Button label="Try again" quiet onPress={() => void library.refresh()} /></>}

    {searching && tab === 'documents' && <>
      {library.searchResults === null && <Notice message="Searching your library…" />}
      {library.searchResults?.length === 0 && <Notice message="No matches. Try different words." />}
      {library.searchResults?.map((row) => <Pressable key={row.id} accessibilityRole="button"
        onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(row.id) } })}>
        <Card><Copy variant="title" numberOfLines={2}>{row.name}</Copy>{row.excerpt && <Copy muted numberOfLines={4}>{row.excerpt}</Copy>}</Card>
      </Pressable>)}
    </>}

    {!searching && tab === 'documents' && <>
      {library.indexing && <Card><Copy variant="mono" muted>Indexing for semantic search…</Copy>
        <Progress value={library.indexing.done} total={library.indexing.total} />
        <Button quiet label="Cancel indexing" onPress={library.cancelIndexing} /></Card>}
      <FlatDocuments documents={library.documents ?? []} onOpen={(id) => router.push({ pathname: '/document/[id]', params: { id: String(id) } })}
        onMenu={setMenuFor} />
      <Button label={library.importState.busy ? 'Opening picker…' : 'Import file'} disabled={library.importState.busy}
        onPress={() => void library.pickForReview()} />
      <Button quiet label="Scan image (OCR)" disabled={library.importState.busy} onPress={() => router.push('/ocr')} />
      <Copy muted>Private imports never leave this device, even when you send an approved request to a provider.</Copy>
    </>}

    {!searching && tab === 'collections' && <>
      <Button quiet label="New collection" onPress={() => setCreateOpen(true)} />
      {(library.collections ?? []).map((collection) => <Pressable key={collection.id} accessibilityRole="button"
        onPress={() => router.push({ pathname: '/collection/[id]', params: { id: String(collection.id) } })}>
        <Card>
          <Copy variant="title">{collection.name}</Copy>
          <Copy muted>{formatCount(collection.documents, 'document')}{collection.localOnly ? ' · private' : ''}</Copy>
        </Card>
      </Pressable>)}
      {library.collections?.length === 0 && <EmptyState title="No collections yet" body="Group related documents together and use them as chat sources." actionLabel="New collection" onAction={() => setCreateOpen(true)} />}
    </>}

    <Dialog visible={menuFor !== null} title={menuFor?.name ?? 'Document'} onClose={() => setMenuFor(null)}>
      {menuFor && <>
        <Copy variant="mono" muted>
          {menuFor.mime === 'application/pdf' ? 'PDF · extracted text' : menuFor.mime === 'text/markdown' ? 'Markdown' : 'Plain text'}
          {' · Revision '}{menuFor.revision}{' · '}{menuFor.chunks} passages · {menuFor.embedded} embedded
        </Copy>
        <MenuRow label={menuFor.localOnly ? 'Allow in approved remote requests' : 'Mark as private (never sent anywhere)'}
          onPress={() => { void library.toggleLocalOnly(menuFor.id, !menuFor.localOnly); setMenuFor(null); }} />
        <MenuRow label="Reindex" description="Rebuild keyword and semantic indexes." onPress={() => { void library.reindex(menuFor.id); setMenuFor(null); }} />
        <MenuRow label="Delete document" danger description="Removes the document everywhere, including collections and chat history references."
          onPress={() => { void library.remove(menuFor.id); setMenuFor(null); }} />
      </>}
      <Button quiet label="Close" onPress={() => setMenuFor(null)} />
    </Dialog>

    <Dialog visible={library.pending !== null} title="Review import" onClose={library.cancelImport}>
      {library.pending && <>
        <Copy variant="title" numberOfLines={2}>{library.pending.name}</Copy>
        <View style={styles.row}>
          <Chip label={library.pending.mime === 'application/pdf' ? 'PDF' : library.pending.mime === 'text/markdown' ? 'Markdown' : 'Plain text'} muted />
          <Chip label={`${Math.max(1, Math.round(library.pending.bytes.byteLength / 1024))} KB`} muted />
          {library.importPreview && <Chip label={`${library.importPreview.passages} passages`} muted />}
        </View>
        <Copy muted>Review before it is stored. Private imports are excluded from every approved remote request.</Copy>
        <Button label="Import" onPress={() => void library.confirmImport(false)} />
        <Button quiet label="Import as private" onPress={() => void library.confirmImport(true)} />
        <Button quiet label="Cancel" onPress={library.cancelImport} />
      </>}
    </Dialog>

    <Dialog visible={createOpen} title="New collection" onClose={() => setCreateOpen(false)}>
      <Field label="Name" value={collectionName} onChangeText={setCollectionName} placeholder="e.g. Research notes" autoCapitalize="sentences" />
      <Button label="Create" disabled={!collectionName.trim()} onPress={() => {
        void library.createCollection(collectionName);
        setCollectionName('');
        setCreateOpen(false);
      }} />
      <Button quiet label="Cancel" onPress={() => { setCollectionName(''); setCreateOpen(false); }} />
    </Dialog>
  </Page>;
}

function FlatDocuments({ documents, onOpen, onMenu }: {
  documents: DocumentStatus[];
  onOpen: (id: number) => void;
  onMenu: (document: DocumentStatus) => void;
}) {
  if (documents.length === 0) {
    return <EmptyState title="Your library is empty" body="Import a PDF, TXT or Markdown file to get started. No AI model is needed." />;
  }
  return <>{documents.map((document) => <Pressable key={document.id} accessibilityRole="button" onPress={() => onOpen(document.id)}>
    <Card>
      <Copy variant="title" numberOfLines={2}>{document.name}</Copy>
      <View style={styles.row}>
        <Chip label={document.mime === 'application/pdf' ? 'PDF' : document.mime === 'text/markdown' ? 'Markdown' : 'Text'} muted />
        <Chip label={document.chunks === 0 ? 'Not indexed' : document.chunks > document.embedded ? 'Keyword ready' : 'Keyword + semantic'} muted />
        {document.revision > 1 && <Chip label={`Rev ${document.revision}`} muted />}
        {document.localOnly && <Chip label="Private" />}
        <Pressable accessibilityRole="button" accessibilityLabel={`Actions for ${document.name}`} onPress={() => onMenu(document)}>
          <Copy variant="mono" muted>Manage</Copy>
        </Pressable>
      </View>
    </Card>
  </Pressable>)}</>;
}

const styles = StyleSheet.create({
  search: { minHeight: 48, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, fontFamily: 'Manrope_400Regular', fontSize: 15 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  tabs: { flexDirection: 'row', gap: 10 },
});
