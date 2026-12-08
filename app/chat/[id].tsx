import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { Button, Card, Chip, Copy, Dialog, Field, Heading, MenuRow, Notice, Page } from '@/components/atelier';
import { useChatSession, type UiMessage } from '@/features/chats/useChatSession';
import { useCitationHealth } from '@/features/chats/useCitationHealth';
import { workspace, type CollectionRow, type DocumentStatus } from '@/database/workspace';
import type { Evidence } from '@/rag/citations';
import type { CitationHealth } from '@/rag/staleness';
import { useTheme } from '@/theme';

export default function ChatScreen() {
  const router = useRouter();
  const { colors, fontScale } = useTheme();
  const session = useChatSession();
  const citationHealth = useCitationHealth(session.messages);
  const draftParam = useLocalSearchParams<{ draft?: string }>().draft;
  const [draft, setDraft] = useState(typeof draftParam === 'string' ? draftParam : '');
  const [editing, setEditing] = useState<UiMessage | null>(null);
  const [renameOpen, setRenameOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [preview, setPreview] = useState<Evidence | null>(null);
  const [modelOpen, setModelOpen] = useState(false);
  const [personaOpen, setPersonaOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<UiMessage | null>(null);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [payloadOpen, setPayloadOpen] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [exportError, setExportError] = useState(false);
  const listRef = useRef<FlatList<UiMessage>>(null);

  const scrollToBottom = useCallback(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, []);

  const openSource = useCallback((documentId: number, locator: number) => {
    router.push({ pathname: '/document/[id]', params: { id: String(documentId), locator: String(locator) } });
  }, [router]);

  const exportChat = useCallback(async () => {
    if (!session.chat) return;
    setExportError(false);
    try {
      const payload = {
        app: 'Knoveliq',
        exportedAt: new Date().toISOString(),
        chat: { id: session.chat.id, title: session.chat.title, mode: session.mode },
        messages: session.messages.map((message) => ({
          role: message.role,
          content: message.content,
          state: message.state,
          model: message.model,
          destination: message.destination,
          evidence: message.evidence,
        })),
      };
      const file = new File(Paths.cache, `knoveliq-chat-${session.chat.id}-${Date.now()}.json`);
      await file.write(JSON.stringify(payload, null, 2));
      await shareAsync(file.uri, { mimeType: 'application/json' });
    } catch {
      setExportError(true);
    }
  }, [session.chat, session.messages, session.mode]);

  const submit = useCallback(() => {
    const text = draft;
    setDraft('');
    if (editing) {
      const target = editing;
      setEditing(null);
      void session.editMessage(target.key, text);
      return;
    }
    void session.send(text);
  }, [draft, editing, session]);

  if (session.chat === undefined) return <Page><Notice message="Opening chat…" /></Page>;
  if (session.chat === null) return <Page><Heading title="Chat not found" /><Button label="Back to Chats" onPress={() => router.replace('/chats')} /></Page>;

  const modeLabel = session.mode === 'documents' ? 'Documents only' : session.mode === 'mixed' ? 'Mixed grounding' : 'General chat';

  return <Page scroll={false}>
    <View style={styles.header}>
      <Button quiet label="← Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/chats')} />
      <View style={styles.headerMain}>
        <Copy variant="heading" numberOfLines={1}>{session.chat.title}</Copy>
        <View style={styles.row}>
          {session.providerLabel && !session.sealed
            ? <Chip muted={session.destination !== 'provider'}
                label={session.destination === 'provider' ? `Open · ${session.providerLabel}` : 'Send via provider?'}
                onPress={() => session.setDestination(session.destination === 'provider' ? 'local' : 'provider')}
                accessibilityLabel="Switch between on-device and provider generation" />
            : <Chip label={session.sealed ? 'Sealed · Offline' : 'On device'} muted />}
          <Chip label={modeLabel} muted />
          {session.generationOptions.length > 0 && <Chip
            label={session.generationOptions.find((option) => option.id === session.activeGeneration)?.name ?? 'No model'}
            onPress={() => setModelOpen(true)} accessibilityLabel="Choose local model" />}
          {session.mode !== 'general' && <Chip label={session.scopeCount > 0 ? `Sources: ${session.scopeCount}` : 'No sources'} onPress={() => setScopeOpen(true)} />}
          <Chip label={session.persona ? `Persona · ${session.persona.name}` : 'Persona'} onPress={() => setPersonaOpen(true)} accessibilityLabel="Choose a persona" />
          {session.memoryCount > 0 && <Chip label={`Memory: ${session.memoryCount}`} onPress={() => router.push('/memory')} accessibilityLabel="Manage saved memory" />}
        </View>
      </View>
      {!session.temporary && <View style={styles.headerActions}>
        <Button quiet label="Rename" onPress={() => { setTitleDraft(session.chat!.title); setRenameOpen(true); }} />
        <Button quiet label="Export" onPress={() => void exportChat()} />
        <Button quiet danger label="Delete" onPress={() => void session.deleteChat()} />
      </View>}
    </View>

    {session.temporary && <Notice message="Temporary chat: messages stay off this device's history. A provider may still retain any request you approve." />}
    {noteSaved && <Notice message="Answer saved to Study → Notes." />}
    {exportError && <Notice error message="Could not export this chat." />}

    <FlatList ref={listRef} data={session.messages} keyExtractor={(message) => message.key}
      contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" onContentSizeChange={scrollToBottom}
      ListEmptyComponent={<Card><Copy variant="title">{session.mode === 'general' ? 'Ask anything.' : 'Ask your documents.'}</Copy>
        <Copy muted>{session.mode === 'general' ? 'In Sealed mode every answer is generated on this device.' : 'Choose the sources this chat may use, then ask.'}</Copy></Card>}
      renderItem={({ item }) => <MessageRow message={item} health={citationHealth(item)} onMenu={setMenuFor} onPreview={setPreview} />}
    />

    {session.consent && <ConsentCard consent={session.consent} expanded={payloadOpen} onToggle={() => setPayloadOpen((value) => !value)}
      onApprove={() => void session.approveSend()} onKeepOffline={session.keepOffline} />}

    <View style={styles.composer}>
      {editing && <Notice message="Editing your message. Sending replaces it and everything after it." />}
      <TextInput value={draft} onChangeText={setDraft} multiline placeholder={editing ? 'Edit your message' : 'Type a message'}
        accessibilityLabel="Message" placeholderTextColor={colors.muted}
        style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card, fontSize: Math.round(15 * fontScale), lineHeight: Math.round(22 * fontScale) }]} />
      {session.streaming
        ? <Button label="Stop" onPress={session.stop} />
        : <Button label={editing ? 'Update' : 'Send'} disabled={!draft.trim()} onPress={submit} />}
    </View>
    {editing && <Button quiet label="Cancel edit" onPress={() => { setEditing(null); setDraft(''); }} />}

    <Dialog visible={menuFor !== null} title="Message" onClose={() => setMenuFor(null)}>
      {menuFor?.role === 'user'
        ? <MenuRow label="Edit and resend" description="Removes this message and everything after it." onPress={() => {
            setDraft(menuFor.content);
            setEditing(menuFor);
            setMenuFor(null);
          }} />
        : <>
          <MenuRow label="Regenerate answer" onPress={() => { setMenuFor(null); void session.regenerate(); }} />
          <MenuRow label="Save answer as note" description="Adds this answer to Study → Notes." onPress={() => {
            const target = menuFor;
            setMenuFor(null);
            if (target) void session.saveAnswerAsNote(target).then((saved) => setNoteSaved(saved));
          }} />
        </>}
      <MenuRow label="Branch from here" description="Copy this conversation into a new chat and continue from this point."
        onPress={() => {
          const target = menuFor;
          setMenuFor(null);
          if (target) void session.branchFrom(target);
        }} />
      <Button quiet label="Close" onPress={() => setMenuFor(null)} />
    </Dialog>

    <Dialog visible={renameOpen} title="Rename chat" onClose={() => setRenameOpen(false)}>
      <Field label="Chat name" value={titleDraft} onChangeText={setTitleDraft} placeholder="Chat name" autoCapitalize="sentences" />
      <Button label="Save name" disabled={!titleDraft.trim()} onPress={() => {
        void session.renameChat(titleDraft);
        setRenameOpen(false);
      }} />
      <Button quiet label="Cancel" onPress={() => setRenameOpen(false)} />
    </Dialog>

    <Dialog visible={preview !== null} title={preview?.documentName ?? 'Source'} onClose={() => setPreview(null)}>
      {preview && <>
        <Chip label={`${preview.id} · Revision ${preview.revision ?? 1} · Locator ${preview.locator}`} muted />
        <Copy selectable>{preview.excerpt}</Copy>
        <Button label="Open document" onPress={() => {
          const target = preview;
          setPreview(null);
          openSource(target.documentId, target.locator);
        }} />
      </>}
      <Button quiet label="Close" onPress={() => setPreview(null)} />
    </Dialog>

    <Dialog visible={modelOpen} title="Local model" onClose={() => setModelOpen(false)}>
      {session.generationOptions.length === 0 && <Copy muted>No generation model is installed. Download one in Models.</Copy>}
      {session.generationOptions.map((option) => <MenuRow key={option.id}
        label={`${option.id === session.activeGeneration ? '✓ ' : ''}${option.name}`}
        description={option.id}
        onPress={() => { void session.chooseGeneration(option.id); setModelOpen(false); }} />)}
      <Button quiet label="Close" onPress={() => setModelOpen(false)} />
    </Dialog>

    <Dialog visible={personaOpen} title="Persona" onClose={() => setPersonaOpen(false)}>
      <Copy muted>Personas add a saved instruction to the assistant while keeping Knoveliq's grounding and citation rules.</Copy>
      <MenuRow label={`${session.persona ? '' : '✓ '}No persona`} description="Use the default Knoveliq voice." onPress={() => { void session.choosePersona(null); setPersonaOpen(false); }} />
      {session.personaOptions.map((option) => <MenuRow key={option.id}
        label={`${session.persona?.id === option.id ? '✓ ' : ''}${option.name}`}
        onPress={() => { void session.choosePersona(option.id); setPersonaOpen(false); }} />)}
      {session.personaOptions.length === 0 && <Copy muted>No saved personas yet.</Copy>}
      <Button quiet label="Manage personas" onPress={() => { setPersonaOpen(false); router.push('/personas'); }} />
      <Button quiet label="Close" onPress={() => setPersonaOpen(false)} />
    </Dialog>

    <ScopeSheet open={scopeOpen} chatId={session.chat.id} onClose={() => setScopeOpen(false)} onSave={(docs, cols) => {
      setScopeOpen(false);
      void session.setScope(docs, cols);
    }} />
  </Page>;
}

function MessageRow({ message, health, onMenu, onPreview }: {
  message: UiMessage;
  health: CitationHealth;
  onMenu: (message: UiMessage) => void;
  onPreview: (entry: Evidence) => void;
}) {
  const { colors } = useTheme();
  const isUser = message.role === 'user';
  const cited = message.evidence;
  const sources = cited.length > 0 ? cited : message.retrieved;
  return <View style={isUser ? styles.userRow : undefined}>
    <Pressable accessibilityRole="button" onLongPress={() => onMenu(message)} delayLongPress={400}>
      <Card style={isUser ? styles.userBubble : undefined}>
        <Copy selectable>{message.content || '…'}</Copy>
        {message.state === 'stopped' && <Copy variant="mono" muted>Stopped</Copy>}
        {message.state === 'failed' && <Copy variant="mono" style={{ color: colors.error }}>Failed</Copy>}
        {message.unverified && <Copy variant="mono" muted>Some cited labels were not in the sources and were removed.</Copy>}
        {message.restricted && <Copy variant="mono" muted>Contains private source content — never sent anywhere.</Copy>}
        {health.stale && <Copy variant="monoSm" style={{ color: colors.warning }}>Source updated: {health.staleNames.join(', ')} changed since this answer. Open a citation to re-check.</Copy>}
        {health.conflicting && <Copy variant="monoSm" style={{ color: colors.warning }}>This answer drew on more than one revision of {health.conflictNames.join(', ')}.</Copy>}
        {!isUser && cited.length === 0 && message.retrieved.length > 0 && <Copy variant="monoSm" muted>Retrieved sources — the model may not have cited each one.</Copy>}
        {!isUser && sources.length > 0 && <View style={styles.row}>
          {sources.map((entry) => <Chip key={entry.id} label={`${entry.id} · ${entry.documentName}`}
            onPress={() => onPreview(entry)}
            accessibilityLabel={`Preview source ${entry.documentName}`} />)}
        </View>}
        {message.model && <Copy variant="mono" muted>{message.destination === 'local' ? `Local · ${message.model}` : `Sent to ${message.destination}`}</Copy>}
      </Card>
    </Pressable>
  </View>;
}

function ConsentCard({ consent, expanded, onToggle, onApprove, onKeepOffline }: {
  consent: NonNullable<ReturnType<typeof useChatSession>['consent']>;
  expanded: boolean;
  onToggle: () => void;
  onApprove: () => void;
  onKeepOffline: () => void;
}) {
  return <Card>
    <Copy variant="heading">Send this request?</Copy>
    <Copy muted>Provider: {consent.providerLabel} · Model: {consent.providerModel}</Copy>
    <Copy variant="mono" selectable>{consent.endpoint}</Copy>
    <Copy muted>The provider may retain the approved request. This approval covers exactly the payload shown and nothing else.</Copy>
    <Button quiet label={expanded ? 'Hide exact payload' : 'Inspect exact payload'} onPress={onToggle} />
    {expanded && <Copy variant="mono" selectable>{consent.body}</Copy>}
    <Button label="Send this request" onPress={onApprove} />
    <Button quiet label="Keep offline" onPress={onKeepOffline} />
  </Card>;
}

function ScopeSheet({ open, chatId, onClose, onSave }: {
  open: boolean;
  chatId: number;
  onClose: () => void;
  onSave: (documentIds: number[], collectionIds: number[]) => void;
}) {
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [documents, setDocuments] = useState<DocumentStatus[]>([]);
  const [memberships, setMemberships] = useState<Map<number, number[]>>(new Map());
  const [selectedDocs, setSelectedDocs] = useState<number[]>([]);
  const [selectedCols, setSelectedCols] = useState<number[]>([]);

  useEffect(() => {
    if (!open || chatId === 0) return;
    let active = true;
    void (async () => {
      const [cols, docs, links, scope] = await Promise.all([
        workspace.collections.list().catch(() => [] as CollectionRow[]),
        workspace.documents.listWithStatus('').catch(() => [] as DocumentStatus[]),
        workspace.collections.membershipsAll().catch(() => [] as { collectionId: number; documentId: number }[]),
        workspace.chats.scopeDocumentIds(chatId).catch(() => [] as number[]),
      ]);
      if (!active) return;
      setCollections(cols);
      setDocuments(docs);
      const map = new Map<number, number[]>();
      for (const link of links) {
        const list = map.get(link.collectionId) ?? [];
        list.push(link.documentId);
        map.set(link.collectionId, list);
      }
      setMemberships(map);
      const colIds = cols.filter((col) => (map.get(col.id) ?? []).some((id) => scope.includes(id))).map((col) => col.id);
      setSelectedCols(colIds);
      setSelectedDocs(scope.filter((id) => !colIds.some((colId) => (map.get(colId) ?? []).includes(id))));    })();
    return () => { active = false; };
  }, [open, chatId]);

  const toggle = (list: number[], setList: (value: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((value) => value !== id) : [...list, id]);
  };

  const coveredBySelection = (documentId: number) => {
    for (const colId of selectedCols) if ((memberships.get(colId) ?? []).includes(documentId)) return true;
    return false;
  };

  return <Dialog visible={open} title="Choose sources" onClose={onClose}>
    <ScrollView style={styles.scopeList}>
      {collections.map((collection) => <MenuRow key={collection.id}
        label={`${selectedCols.includes(collection.id) ? '✓ ' : ''}${collection.name}`}
        description={`${collection.documents} documents`}
        onPress={() => toggle(selectedCols, setSelectedCols, collection.id)} />)}
      {documents.filter((document) => !coveredBySelection(document.id)).map((document) => <MenuRow key={document.id}
        label={`${selectedDocs.includes(document.id) ? '✓ ' : ''}${document.name}`}
        onPress={() => toggle(selectedDocs, setSelectedDocs, document.id)} />)}
    </ScrollView>
    <Button label="Save sources" onPress={() => {
      const direct = new Set(selectedDocs);
      for (const colId of selectedCols) for (const id of memberships.get(colId) ?? []) direct.add(id);
      onSave([...direct], selectedCols);
    }} />
    <Button quiet label="Cancel" onPress={onClose} />
  </Dialog>;
}

const styles = StyleSheet.create({
  header: { gap: 12 },
  headerMain: { gap: 6 },
  headerActions: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  list: { gap: 12, paddingVertical: 8 },
  userRow: { alignItems: 'flex-end' },
  userBubble: { maxWidth: '85%', alignSelf: 'flex-end' },
  composer: { gap: 10 },
  input: { minHeight: 48, maxHeight: 120, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, paddingTop: 12, fontFamily: 'Manrope_400Regular', fontSize: 15 },
  scopeList: { maxHeight: 320 },
});
