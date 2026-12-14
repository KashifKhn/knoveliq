import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Dialog, Field, MenuRow, Notice, Page } from '@/components/atelier';
import { Icon, PreviewRow, Tag } from '@/components/shell';
import { workspace, type DocumentRow } from '@/database/workspace';
import { useTheme } from '@/theme';

export default function CollectionScreen() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(params.id);
  const valid = Number.isSafeInteger(id) && id >= 1;
  const [name, setName] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [available, setAvailable] = useState<DocumentRow[]>([]);
  const [missing, setMissing] = useState(!valid);
  const [renameOpen, setRenameOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [localOnly, setLocalOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<DocumentRow | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const reload = useCallback(() => {
    if (!valid) { setMissing(true); return; }
    let active = true;
    void (async () => {
      try {
        const [collection, members, all] = await Promise.all([
          workspace.collections.list().then((rows) => rows.find((row) => row.id === id)),
          workspace.collections.documents(id),
          workspace.documents.list(''),
        ]);
        if (!active) return;
        if (!collection) { setMissing(true); return; }
        setName(collection.name);
        setLocalOnly(collection.localOnly);
        setDocuments(members);
        const memberIds = new Set(members.map((row) => row.id));
        setAvailable(all.filter((row) => !memberIds.has(row.id)));
        setMissing(false);
      } catch {
        if (active) setMissing(true);
      }
    })();
    return () => { active = false; };
  }, [id, valid]);

  useFocusEffect(useCallback(() => { reload(); return () => undefined; }, [reload]));

  async function chatWithCollection() {
    if (busy || documents.length === 0) return;
    setBusy(true);
    try {
      const chatId = await workspace.chats.create({ title: name ?? 'Collection chat', mode: 'documents' });
      await workspace.chats.setScope(chatId, documents.map((document) => document.id), [id]);
      router.push(`/chat/${chatId}?mode=documents`);
    } finally {
      setBusy(false);
    }
  }

  if (missing) return <Page><Notice message="Collection not found." /><Button label="Back to Library" onPress={() => router.replace('/library')} /></Page>;

  return <Page contentStyle={styles.page}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/library'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.headerTitle, { color: dark ? colors.text : colors.brandDepth }]}>{name ?? 'Collection'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Collection options" onPress={() => setOptionsOpen(true)} style={styles.headerIcon}>
        <Icon name="dots-vertical" size={20} color={colors.textVariant} />
      </Pressable>
    </View>

    <View style={styles.summary}>
      <View style={styles.summaryTop}>
        {localOnly
          ? <View style={[styles.localPill, { backgroundColor: colors.primaryContainer, borderColor: colors.outline }]}>
            <Icon name="lock-outline" size={14} color={colors.sealed} />
            <Text style={[styles.pillLabel, { color: colors.sealed }]}>Local only</Text>
          </View>
          : <Tag label="Collection" />}
        <Text style={[styles.mono, { color: colors.textVariant }]}>{documents.length} {documents.length === 1 ? 'doc' : 'docs'} · {available.length} addable</Text>
      </View>
      <Text style={[styles.name, { color: dark ? colors.text : colors.brandDepth }]} numberOfLines={2}>{name ?? 'Collection'}</Text>
      <Text style={[styles.description, { color: colors.textVariant }]}>Documents here can be selected together as sources for a grounded chat.</Text>
      <View style={styles.actionRow}>
        <View style={styles.actionCell}><Button label={busy ? 'Opening…' : 'Chat with collection'} disabled={busy || documents.length === 0} onPress={() => void chatWithCollection()} /></View>
        <View style={styles.actionCell}><Button quiet label="Add documents" onPress={() => setAddOpen(true)} /></View>
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Documents</Text>
      {documents.length === 0
        ? <View style={[styles.empty, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
          <Icon name="folder-outline" size={24} color={colors.accent} />
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Empty collection</Text>
          <Text style={[styles.description, { color: colors.textVariant }]}>Add documents to use this collection as a chat source.</Text>
          <Button quiet label="Add documents" onPress={() => setAddOpen(true)} />
        </View>
        : documents.map((document) => <PreviewRow key={document.id} icon="file-document-outline" title={document.name}
          subtitle={document.excerpt?.slice(0, 80) || 'Document'}
          onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(document.id) } })}
          trailingNode={<Pressable accessibilityRole="button" accessibilityLabel={`Remove ${document.name} from collection`} hitSlop={8}
            onPress={() => setRemoveTarget(document)} style={styles.removeButton}>
            <Icon name="close" size={18} color={colors.textVariant} />
          </Pressable>} />)}
    </View>

    <Dialog visible={addOpen} title="Add documents" onClose={() => setAddOpen(false)}>
      {available.length === 0 && <Text style={[styles.description, { color: colors.textVariant }]}>Every document is already in this collection.</Text>}
      <ScrollView style={styles.list}>
        {available.map((document) => <MenuRow key={document.id} label={document.name} description={document.excerpt?.slice(0, 80) || undefined} onPress={() => {
          void workspace.collections.addDocument(id, document.id).then(() => { reload(); setAddOpen(false); });
        }} />)}
      </ScrollView>
      <Button quiet label="Close" onPress={() => setAddOpen(false)} />
    </Dialog>

    <Dialog visible={optionsOpen} title="Collection options" onClose={() => setOptionsOpen(false)}>
      <MenuRow label="Rename collection" onPress={() => { setOptionsOpen(false); setNameDraft(name ?? ''); setRenameOpen(true); }} />
      <MenuRow label={localOnly ? 'Allow in approved remote requests' : 'Mark collection private'}
        description={localOnly ? 'Documents may be included only when you approve an exact request.' : 'Keeps every document here out of remote provider requests.'}
        onPress={() => {
          const next = !localOnly;
          setLocalOnly(next);
          setOptionsOpen(false);
          void workspace.collections.setLocalOnly(id, next).catch(() => setLocalOnly(!next));
        }} />
      <MenuRow label="Delete collection" danger description="Keeps the documents and only removes this grouping."
        onPress={() => { setOptionsOpen(false); setConfirmingDelete(true); }} />
    </Dialog>

    <Dialog visible={renameOpen} title="Rename collection" onClose={() => setRenameOpen(false)}>
      <Field label="Collection name" value={nameDraft} onChangeText={setNameDraft} placeholder="Collection name" autoCapitalize="sentences" />
      <Button label="Save name" disabled={!nameDraft.trim()} onPress={() => {
        void workspace.collections.rename(id, nameDraft.trim().slice(0, 80)).then(() => { setName(nameDraft.trim().slice(0, 80)); setRenameOpen(false); });
      }} />
      <Button quiet label="Cancel" onPress={() => setRenameOpen(false)} />
    </Dialog>

    <ConfirmDialog visible={removeTarget !== null}
      title="Remove document?"
      message={removeTarget ? `Removes ${removeTarget.name} from this collection. The file stays in your library.` : ''}
      confirmLabel="Remove"
      onCancel={() => setRemoveTarget(null)}
      onConfirm={() => {
        if (removeTarget) void workspace.collections.removeDocument(id, removeTarget.id).then(reload);
        setRemoveTarget(null);
      }} />

    <ConfirmDialog visible={confirmingDelete}
      title="Delete collection?"
      message="Keeps the documents and only removes this grouping."
      onCancel={() => setConfirmingDelete(false)}
      onConfirm={() => {
        setConfirmingDelete(false);
        void workspace.collections.delete(id).then(() => router.replace('/library'));
      }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { flex: 1, paddingTop: 8, paddingBottom: 32, gap: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  summary: { gap: 12 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  localPill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 9999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 4 },
  pillLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  name: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  description: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  actionRow: { flexDirection: 'row', gap: 12, paddingTop: 4 },
  actionCell: { flex: 1 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  empty: { borderWidth: 1, borderRadius: 20, padding: 16, alignItems: 'center', gap: 8 },
  emptyTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  removeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  list: { maxHeight: 360 },
});
