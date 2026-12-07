import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Copy, Dialog, EmptyState, Field, MenuRow, Notice, Page, ScreenHeader } from '@/components/atelier';
import { workspace, type PersonaRow } from '@/database/workspace';

export default function Personas() {
  const router = useRouter();
  const [personas, setPersonas] = useState<PersonaRow[]>([]);
  const [error, setError] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<PersonaRow | null>(null);
  const [name, setName] = useState('');
  const [body, setBody] = useState('');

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
    setEditorOpen(true);
  }

  async function save() {
    const trimmedName = name.trim();
    const trimmedBody = body.trim();
    if (!trimmedName || !trimmedBody) return;
    if (editing) await workspace.personas.update(editing.id, trimmedName.slice(0, 60), trimmedBody).catch(() => setError(true));
    else await workspace.personas.create(trimmedName.slice(0, 60), trimmedBody).catch(() => setError(true));
    setEditorOpen(false);
    await refresh();
  }

  function remove(persona: PersonaRow) {
    Alert.alert('Delete persona?', `“${persona.name}” will be removed. Chats that used it keep their messages.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        void workspace.personas.remove(persona.id).catch(() => setError(true)).then(refresh);
      } },
    ]);
  }

  return <Page>
    <ScreenHeader title="Personas" subtitle="Saved instructions you can attach to any chat." onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    {error && <Notice error message="Could not read your personas." />}
    <Button label="New persona" onPress={() => openEditor()} />
    {personas.length === 0 && <EmptyState title="No personas yet" body="Create a persona such as 'Socratic tutor' or 'Concise editor'. It is added to the assistant instructions and never leaves this device unless you approve a remote request." />}
    {personas.map((persona) => <Card key={persona.id}>
      <Copy variant="title" numberOfLines={1}>{persona.name}</Copy>
      <Copy muted numberOfLines={4}>{persona.body}</Copy>
      <MenuRow label="Edit persona" onPress={() => openEditor(persona)} />
      <MenuRow label="Delete persona" danger onPress={() => void remove(persona)} />
    </Card>)}

    <Dialog visible={editorOpen} title={editing ? 'Edit persona' : 'New persona'} onClose={() => setEditorOpen(false)}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Socratic tutor" autoCapitalize="sentences" />
      <Field label="Instructions" value={body} onChangeText={setBody} multiline autoCapitalize="sentences" placeholder="Describe how the assistant should respond" />
      <Copy muted>Personas cannot weaken grounding: document chats still require citations and abstain when evidence is missing.</Copy>
      <Button label={editing ? 'Save changes' : 'Create persona'} disabled={!name.trim() || !body.trim()} onPress={() => void save()} />
      <Button quiet label="Cancel" onPress={() => setEditorOpen(false)} />
    </Dialog>
  </Page>;
}
