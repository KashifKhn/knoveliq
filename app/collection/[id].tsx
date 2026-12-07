import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Copy, Dialog, Field, Heading, MenuRow, Notice, Page } from '@/components/atelier';
import { workspace, type DocumentRow } from '@/database/workspace';
import { useFocusEffect } from 'expo-router';

export default function CollectionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(params.id);
  const valid = Number.isSafeInteger(id) && id >= 1;
  const [name, setName] = useState<string | null>(null);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [available, setAvailable] = useState<DocumentRow[]>([]);
  const [missing, setMissing] = useState(!valid);
  const [renameOpen, setRenameOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [localOnly, setLocalOnly] = useState(false);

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
      } catch {
        if (active) setMissing(true);
      }
    })();
    return () => { active = false; };
  }, [id, valid]);

  useFocusEffect(useCallback(() => { reload(); return () => undefined; }, [reload]));

  if (missing) return <Page><Heading title="Collection not found" /><Button label="Back to Library" onPress={() => router.replace('/library')} /></Page>;

  return <Page>
    <Button quiet label="← Back to Library" onPress={() => router.canGoBack() ? router.back() : router.replace('/library')} />
    <Heading title={name ?? 'Collection'} caption="Documents in this collection can be selected as chat sources together." />
    <Button quiet label="Rename collection" onPress={() => { setNameDraft(name ?? ''); setRenameOpen(true); }} />
    <Card>
      <Copy variant="heading">{localOnly ? 'Private collection' : 'Collection privacy'}</Copy>
      <Copy muted>{localOnly
        ? 'Documents in this collection are excluded from every approved remote request, even if a document is not marked private itself.'
        : 'Mark this collection private to keep all of its documents out of remote provider requests.'}</Copy>
      <Button quiet label={localOnly ? 'Allow in approved remote requests' : 'Mark collection private'} onPress={() => {
        const next = !localOnly;
        void workspace.collections.setLocalOnly(id, next).then(() => setLocalOnly(next));
      }} />
    </Card>
    {documents.length === 0 && <Card><Copy variant="title">Empty collection</Copy><Copy muted>Add documents below.</Copy></Card>}
    {documents.map((document) => <Pressable key={document.id} accessibilityRole="button"
      onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(document.id) } })}>
      <Card><Copy variant="title" numberOfLines={1}>{document.name}</Copy></Card>
    </Pressable>)}
    {documents.length > 0 && <Card>
      <Copy variant="heading">Members</Copy>
      {documents.map((document) => <View key={document.id} style={styles.row}>
        <Copy numberOfLines={1}>{document.name}</Copy>
        <Button quiet danger label="Unlink" onPress={() => {
          void workspace.collections.removeDocument(id, document.id).then(reload);
        }} />
      </View>)}
    </Card>}
    {available.length > 0 && <Card>
      <Copy variant="heading">Add documents</Copy>
      {available.map((document) => <MenuRow key={document.id} label={document.name} onPress={() => {
        void workspace.collections.addDocument(id, document.id).then(reload);
      }} />)}
    </Card>}
    <Card>
      <Copy variant="heading">Danger zone</Copy>
      <Copy muted>Deleting the collection keeps the documents and only removes this grouping.</Copy>
      <Button quiet danger label="Delete collection" onPress={() => {
        void workspace.collections.delete(id).then(() => router.replace('/library'));
      }} />
    </Card>
    <Chip label="Unlink keeps the document · Delete removes it everywhere" muted />
    <Notice message="Documents removed from your library disappear from all collections automatically." />

    <Dialog visible={renameOpen} title="Rename collection" onClose={() => setRenameOpen(false)}>
      <Field label="Collection name" value={nameDraft} onChangeText={setNameDraft} placeholder="Collection name" autoCapitalize="sentences" />
      <Button label="Save name" disabled={!nameDraft.trim()} onPress={() => {
        void workspace.collections.rename(id, nameDraft.trim().slice(0, 80)).then(() => { setName(nameDraft.trim().slice(0, 80)); setRenameOpen(false); });
      }} />
      <Button quiet label="Cancel" onPress={() => setRenameOpen(false)} />
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 6 },
});
