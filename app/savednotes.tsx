import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Dialog, Field, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, IconButton } from '@/components/shell';
import { workspace, type NoteRow } from '@/database/workspace';
import { useTheme } from '@/theme';

const when = (value: number) => {
  try {
    return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
};

export default function SavedNotes() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [error, setError] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<NoteRow | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<NoteRow | null>(null);

  const refresh = useCallback(() => {
    void workspace.notes.list().then((rows) => { setNotes(rows); setError(false); }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  function openEditor(note?: NoteRow) {
    setEditing(note ?? null);
    setTitle(note?.title ?? '');
    setBody(note?.body ?? '');
    setEditorOpen(true);
  }

  async function save() {
    const nextTitle = title.trim();
    const nextBody = body.trim();
    if (!nextTitle || !nextBody) return;
    if (editing) await workspace.notes.update(editing.id, nextTitle, nextBody).catch(() => setError(true));
    else await workspace.notes.create(nextTitle, nextBody).catch(() => setError(true));
    setEditorOpen(false);
    refresh();
  }

  function remove(note: NoteRow) {
    setDeleteTarget(note);
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Saved notes" onBack={() => router.canGoBack() ? router.back() : router.replace('/study')}
      right={<IconButton name="plus" label="New note" onPress={() => openEditor()} />} />

    <Text style={[styles.mono, { color: colors.textVariant }]}>{notes.length} {notes.length === 1 ? 'note' : 'notes'} · Stored locally</Text>
    {error && <Notice error message="Could not read your notes." />}

    {notes.length === 0 && <View style={[styles.empty, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>No notes yet</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Write one while reading a document or after a chat.</Text>
      <Button quiet label="New note" onPress={() => openEditor()} />
    </View>}

    {notes.map((note) => <Pressable key={note.id} accessibilityRole="button" accessibilityLabel={`Edit ${note.title}`} onPress={() => openEditor(note)}
      onLongPress={() => remove(note)} delayLongPress={500}
      style={({ pressed }) => [styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.8 : 1 }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.eyebrow, { color: colors.accent }]}>Saved note</Text>
        <Text style={[styles.mono, { color: colors.textMuted }]}>{when(note.updatedAt)}</Text>
      </View>
      <Text style={[styles.cardTitle, { color: dark ? colors.text : colors.brandDepth }]} numberOfLines={2}>{note.title}</Text>
      <Text style={[styles.body, { color: colors.textVariant }]} numberOfLines={4}>{note.body}</Text>
      <View style={[styles.cardFooter, { borderTopColor: colors.outline }]}>
        <Text style={[styles.mono, { color: colors.textVariant }]}>Tap to edit</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${note.title}`} hitSlop={8} onPress={() => remove(note)} style={styles.deleteButton}>
          <Icon name="delete-outline" size={18} color={colors.textVariant} />
        </Pressable>
      </View>
    </Pressable>)}

    <Dialog visible={editorOpen} title={editing ? 'Edit note' : 'New note'} onClose={() => setEditorOpen(false)}>
      <Field label="Title" value={title} onChangeText={setTitle} autoCapitalize="sentences" placeholder="Note title" />
      <Field label="Text" value={body} onChangeText={setBody} multiline autoCapitalize="sentences" placeholder="Write here" />
      <Button label={editing ? 'Save changes' : 'Save note'} disabled={!title.trim() || !body.trim()} onPress={() => void save()} />
      <Button quiet label="Cancel" onPress={() => setEditorOpen(false)} />
    </Dialog>

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete note?"
      message={deleteTarget ? `“${deleteTarget.title}” will be removed from this device.` : ''}
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void workspace.notes.remove(deleteTarget.id).then(refresh);
        setDeleteTarget(null);
      }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  empty: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8, alignItems: 'flex-start' },
  emptyTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  deleteButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
