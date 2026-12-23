import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Dialog, Field, Notice, Page } from '@/components/atelier';
import { Icon, Toggle } from '@/components/shell';
import { workspace, type MemoryRow } from '@/database/workspace';
import { useTheme } from '@/theme';

const savedOn = (value: number) => {
  try {
    return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
};

export default function Memory() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [error, setError] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<MemoryRow | null>(null);
  const [body, setBody] = useState('');
  const [restricted, setRestricted] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<MemoryRow | null>(null);

  const refresh = useCallback(async () => {
    try {
      setMemories(await workspace.memories.list());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  function openEditor(memory?: MemoryRow) {
    setEditing(memory ?? null);
    setBody(memory?.body ?? '');
    setRestricted(memory?.restricted ?? true);
    setEditorOpen(true);
  }

  async function save() {
    const text = body.trim();
    if (!text) return;
    if (editing) await workspace.memories.update(editing.id, text, restricted).catch(() => setError(true));
    else await workspace.memories.create(text, restricted).catch(() => setError(true));
    setEditorOpen(false);
    await refresh();
  }

  function remove(memory: MemoryRow) {
    setDeleteTarget(memory);
  }

  return <Page contentStyle={styles.page}
    overlay={<View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      <Button quiet label="Add memory" onPress={() => openEditor()} />
    </View>}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <View style={styles.headerMain}>
        <Text accessibilityRole="header" style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>Memory</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{memories.length} {memories.length === 1 ? 'fact' : 'facts'} · Stored only on this device</Text>
      </View>
    </View>

    <Text style={[styles.body, { color: colors.textVariant }]}>
      Nothing is remembered automatically. Each fact below is added to new answers only while it is saved here. Facts stay local-only unless you allow them in an approved remote request.
    </Text>

    {error && <Notice error message="Could not read your saved memory." />}

    {memories.length === 0 && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Icon name="brain" size={24} color={colors.accent} />
      <Text style={[styles.cardTitle, { color: colors.text }]}>Nothing remembered yet</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Save a stable fact such as “I am preparing for the AWS solutions architect exam” to give new chats useful context.</Text>
    </View>}

    {memories.map((memory) => <View key={memory.id} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.body, { color: colors.text }]}>{memory.body}</Text>
      <View style={[styles.cardFooter, { borderTopColor: colors.outline }]}>
        <Text style={[styles.mono, { color: colors.accent }]}>Saved {savedOn(memory.createdAt)} · {memory.restricted ? 'Local only' : 'Remote allowed'}</Text>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel="Edit memory" onPress={() => openEditor(memory)} hitSlop={8} style={styles.iconButton}>
            <Icon name="pencil-outline" size={18} color={colors.textVariant} />
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Delete memory" onPress={() => remove(memory)} hitSlop={8} style={styles.iconButton}>
            <Icon name="delete-outline" size={18} color={colors.textVariant} />
          </Pressable>
        </View>
      </View>
    </View>)}

    <Dialog visible={editorOpen} title={editing ? 'Edit memory' : 'Add memory'} onClose={() => setEditorOpen(false)}>
      <Field label="Fact" value={body} onChangeText={setBody} multiline autoCapitalize="sentences" placeholder="Something durable and useful to remember" />
      <View style={styles.toggleRow}>
        <View style={styles.toggleText}>
          <Text style={[styles.label, { color: colors.text }]}>Allow in approved remote requests</Text>
          <Text style={[styles.body, { color: colors.textVariant }]}>{restricted ? 'Off: excluded from every remote payload.' : 'On: included in the exact payload you approve.'}</Text>
        </View>
        <Toggle label="Allow memory fact in approved remote requests" value={!restricted} onChange={(allow) => setRestricted(!allow)} />
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>Keep it short and factual. Avoid secrets, passwords or anything you would not want in an approved provider request.</Text>
      <Button label={editing ? 'Save changes' : 'Save memory'} disabled={!body.trim()} onPress={() => void save()} />
      <Button quiet label="Cancel" onPress={() => setEditorOpen(false)} />
    </Dialog>

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete memory?"
      message="This fact will stop being added to new answers. Existing chats are unchanged."
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void workspace.memories.remove(deleteTarget.id).catch(() => setError(true)).then(refresh);
        setDeleteTarget(null);
      }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 120, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerMain: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  toggleText: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
