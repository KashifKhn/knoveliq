import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Copy, Dialog, EmptyState, Field, MenuRow, Notice, Page, ScreenHeader } from '@/components/atelier';
import { workspace, type MemoryRow } from '@/database/workspace';

export default function Memory() {
  const router = useRouter();
  const [memories, setMemories] = useState<MemoryRow[]>([]);
  const [error, setError] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<MemoryRow | null>(null);
  const [body, setBody] = useState('');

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
    setEditorOpen(true);
  }

  async function save() {
    const text = body.trim();
    if (!text) return;
    if (editing) await workspace.memories.update(editing.id, text).catch(() => setError(true));
    else await workspace.memories.create(text).catch(() => setError(true));
    setEditorOpen(false);
    await refresh();
  }

  function remove(memory: MemoryRow) {
    Alert.alert('Delete memory?', 'This fact will stop being added to new answers. Existing chats are unchanged.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        void workspace.memories.remove(memory.id).catch(() => setError(true)).then(refresh);
      } },
    ]);
  }

  return <Page>
    <ScreenHeader title="Memory" subtitle="Facts you choose to remember, added to new answers." onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    <Card>
      <Copy variant="heading">Inspectable and opt-in</Copy>
      <Copy muted>Nothing is remembered automatically. Each saved fact is listed here, can be edited or deleted at any time, and is never sent to a provider unless you approve a request whose exact payload includes it.</Copy>
    </Card>
    {error && <Notice error message="Could not read your saved memory." />}
    <Button label="Add memory" onPress={() => openEditor()} />
    {memories.length === 0 && <EmptyState title="Nothing remembered yet" body="Save a stable fact such as “I am preparing for the AWS solutions architect exam” to give new chats useful context." />}
    {memories.map((memory) => <Card key={memory.id}>
      <Copy numberOfLines={4}>{memory.body}</Copy>
      <MenuRow label="Edit memory" onPress={() => openEditor(memory)} />
      <MenuRow label="Delete memory" danger onPress={() => remove(memory)} />
    </Card>)}

    <Dialog visible={editorOpen} title={editing ? 'Edit memory' : 'Add memory'} onClose={() => setEditorOpen(false)}>
      <Field label="Fact" value={body} onChangeText={setBody} multiline autoCapitalize="sentences" placeholder="Something durable and useful to remember" />
      <Copy muted>Keep it short and factual. Avoid secrets, passwords or anything you would not want in an approved provider request.</Copy>
      <Button label={editing ? 'Save changes' : 'Save memory'} disabled={!body.trim()} onPress={() => void save()} />
      <Button quiet label="Cancel" onPress={() => setEditorOpen(false)} />
    </Dialog>
  </Page>;
}
