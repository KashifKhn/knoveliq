import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Dialog, Field, Notice, Page } from '@/components/atelier';
import { Icon, Toggle } from '@/components/shell';
import { workspace, type PersonaRow } from '@/database/workspace';
import { useTheme } from '@/theme';

export default function Personas() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const [personas, setPersonas] = useState<PersonaRow[]>([]);
  const [error, setError] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PersonaRow | null>(null);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [restricted, setRestricted] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<PersonaRow | null>(null);

  const refresh = useCallback(async () => {
    try {
      setPersonas(await workspace.personas.list());
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  function openEditor(persona?: PersonaRow) {
    setEditing(persona ?? null);
    setName(persona?.name ?? '');
    setBody(persona?.body ?? '');
    setRestricted(persona?.restricted ?? true);
    setEditorOpen(true);
  }

  async function save() {
    const trimmedName = name.trim();
    const trimmedBody = body.trim();
    if (!trimmedName || !trimmedBody) return;
    if (editing) await workspace.personas.update(editing.id, trimmedName.slice(0, 60), trimmedBody, restricted).catch(() => setError(true));
    else await workspace.personas.create(trimmedName.slice(0, 60), trimmedBody, restricted).catch(() => setError(true));
    setEditorOpen(false);
    await refresh();
  }

  function remove(persona: PersonaRow) {
    setDeleteTarget(persona);
  }

  return <Page contentStyle={styles.page}
    overlay={<View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      <Button label="Create persona" onPress={() => openEditor()} />
    </View>}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <View style={styles.headerMain}>
        <Text accessibilityRole="header" style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>AI Personas</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{personas.length} {personas.length === 1 ? 'persona' : 'personas'} · Saved locally</Text>
      </View>
    </View>

    {error && <Notice error message="Could not read your personas." />}

    {personas.length === 0 && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Icon name="account-voice" size={24} color={colors.accent} />
      <Text style={[styles.cardTitle, { color: colors.text }]}>No personas yet</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Create a persona such as “Socratic tutor” or “Concise editor”. Personas are local-only by default; opt one in to include it in an approved remote request.</Text>
    </View>}

    {personas.map((persona) => <View key={persona.id} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <View style={styles.cardName}>
          <Icon name="account-voice" size={22} color={colors.accent} />
          <Text numberOfLines={1} style={[styles.cardTitle, { color: colors.text }]}>{persona.name}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${persona.name}`} onPress={() => openEditor(persona)} hitSlop={8} style={styles.iconButton}>
          <Icon name="pencil-outline" size={18} color={colors.textVariant} />
        </Pressable>
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>{persona.body}</Text>
      <View style={[styles.cardFooter, { borderTopColor: colors.outline }]}>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{persona.restricted ? 'Local only · never sent' : 'May be sent after approval'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${persona.name}`} onPress={() => remove(persona)} hitSlop={8} style={styles.iconButton}>
          <Icon name="delete-outline" size={18} color={colors.textVariant} />
        </Pressable>
      </View>
    </View>)}

    <Dialog visible={editorOpen} title={editing ? 'Edit persona' : 'New persona'} onClose={() => setEditorOpen(false)}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Socratic tutor" autoCapitalize="sentences" />
      <Field label="Instructions" value={body} onChangeText={setBody} multiline autoCapitalize="sentences" placeholder="Describe how the assistant should respond" />
      <View style={styles.toggleRow}>
        <View style={styles.toggleText}>
          <Text style={[styles.label, { color: colors.text }]}>Allow in approved remote requests</Text>
          <Text style={[styles.body, { color: colors.textVariant }]}>{restricted ? 'Off: excluded from every remote payload.' : 'On: included in the exact payload you approve.'}</Text>
        </View>
        <Toggle label="Allow persona in approved remote requests" value={!restricted} onChange={(allow) => setRestricted(!allow)} />
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>Personas cannot weaken grounding: document chats still require citations and abstain when evidence is missing.</Text>
      <Button label={editing ? 'Save changes' : 'Create persona'} disabled={!name.trim() || !body.trim()} onPress={() => void save()} />
      <Button quiet label="Cancel" onPress={() => setEditorOpen(false)} />
    </Dialog>

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete persona?"
      message={deleteTarget ? `“${deleteTarget.name}” will be removed. Chats that used it keep their messages.` : ''}
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void workspace.personas.remove(deleteTarget.id).catch(() => setError(true)).then(refresh);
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
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardName: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24, flexShrink: 1 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  toggleText: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
