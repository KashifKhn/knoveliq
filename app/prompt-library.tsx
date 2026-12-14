import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Dialog, Field, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, IconButton } from '@/components/shell';
import { workspace, type PromptRow } from '@/database/workspace';
import { useTheme } from '@/theme';

export default function PromptLibrary() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const [prompts, setPrompts] = useState<PromptRow[]>([]);
  const [error, setError] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PromptRow | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PromptRow | null>(null);

  const refresh = useCallback(() => {
    void workspace.prompts.list().then((rows) => { setPrompts(rows); setError(false); }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  function openEditor(prompt?: PromptRow) {
    setEditing(prompt ?? null);
    setTitle(prompt?.title ?? '');
    setBody(prompt?.body ?? '');
    setEditorOpen(true);
  }

  async function save() {
    const nextTitle = title.trim();
    const nextBody = body.trim();
    if (!nextTitle || !nextBody) return;
    if (editing) await workspace.prompts.update(editing.id, nextTitle, nextBody).catch(() => setError(true));
    else await workspace.prompts.create(nextTitle, nextBody).catch(() => setError(true));
    setEditorOpen(false);
    refresh();
  }

  function remove(prompt: PromptRow) {
    setDeleteTarget(prompt);
  }

  async function usePrompt(prompt: PromptRow) {
    const chatId = await workspace.chats.create({ title: prompt.title.slice(0, 48), mode: 'general' }).catch(() => null);
    if (chatId) router.push(`/chat/${chatId}?mode=general&draft=${encodeURIComponent(prompt.body)}`);
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Prompt library" onBack={() => router.canGoBack() ? router.back() : router.replace('/study')}
      right={<IconButton name="plus" label="Add prompt" onPress={() => openEditor()} />} />

    <Text style={[styles.mono, { color: colors.textVariant }]}>{prompts.length} saved {prompts.length === 1 ? 'prompt' : 'prompts'}</Text>
    {error && <Notice error message="Could not read your prompts." />}

    {prompts.length === 0 && <View style={[styles.empty, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>No saved prompts</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Save a question you ask often and reuse it in any chat.</Text>
      <Button quiet label="Add prompt" onPress={() => openEditor()} />
    </View>}

    {prompts.map((prompt) => <View key={prompt.id} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.eyebrow, { color: colors.accent }]}>Prompt</Text>
        <Pressable accessibilityRole="button" onPress={() => void usePrompt(prompt)} hitSlop={6}
          style={[styles.useButton, { backgroundColor: colors.primaryContainer }]}>
          <Text style={[styles.useLabel, { color: colors.sealed }]}>Use</Text>
          <Icon name="arrow-right" size={16} color={colors.sealed} />
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${prompt.title}`} onPress={() => openEditor(prompt)}>
        <Text style={[styles.cardTitle, { color: dark ? colors.text : colors.brandDepth }]} numberOfLines={2}>{prompt.title}</Text>
      </Pressable>
      <Text style={[styles.body, { color: colors.textVariant }]} numberOfLines={4}>{prompt.body}</Text>
      <View style={[styles.cardFooter, { borderTopColor: colors.outline }]}>
        <Text style={[styles.mono, { color: colors.textVariant }]}>Tap title to edit</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${prompt.title}`} hitSlop={8} onPress={() => remove(prompt)} style={styles.deleteButton}>
          <Icon name="delete-outline" size={18} color={colors.textVariant} />
        </Pressable>
      </View>
    </View>)}

    <Dialog visible={editorOpen} title={editing ? 'Edit prompt' : 'New prompt'} onClose={() => setEditorOpen(false)}>
      <Field label="Title" value={title} onChangeText={setTitle} autoCapitalize="sentences" placeholder="Prompt title" />
      <Field label="Prompt" value={body} onChangeText={setBody} multiline autoCapitalize="sentences" placeholder="Describe the request" />
      <Button label={editing ? 'Save changes' : 'Save prompt'} disabled={!title.trim() || !body.trim()} onPress={() => void save()} />
      <Button quiet label="Cancel" onPress={() => setEditorOpen(false)} />
    </Dialog>

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete prompt?"
      message={deleteTarget ? `“${deleteTarget.title}” will be removed from this device.` : ''}
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void workspace.prompts.remove(deleteTarget.id).then(refresh);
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
  useButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 12, borderRadius: 12 },
  useLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  deleteButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
