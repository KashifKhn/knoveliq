import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { File, Paths } from 'expo-file-system';
import { shareAsync } from 'expo-sharing';
import { discardCachedFile } from '@/features/media-cache';
import * as Clipboard from 'expo-clipboard';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Button, Chip, ConfirmDialog, Copy, Dialog, Field, Gem, MenuRow, Notice, Page, ThinkingDots } from '@/components/atelier';
import { Markdown } from '@/components/markdown';
import { Icon, SearchField, type IconName } from '@/components/shell';
import { showToast } from '@/components/toast';
import { useChatSession, type UiMessage } from '@/features/chats/useChatSession';
import { useCitationHealth } from '@/features/chats/useCitationHealth';
import { useWorkspace } from '@/features/workspace/state';
import { catalogEntry } from '@/models/catalog';
import { workspace, type CollectionRow, type DocumentStatus } from '@/database/workspace';
import type { Evidence } from '@/rag/citations';
import type { CitationHealth } from '@/rag/staleness';
import { useTheme } from '@/theme';
import { formatInfo } from '@/providers/wire';

export default function ChatScreen() {
  const router = useRouter();
  const { colors, dark, fontScale } = useTheme();
  const session = useChatSession();
  const { state } = useWorkspace();
  const citationHealth = useCitationHealth(session.messages);
  const draftParam = useLocalSearchParams<{ draft?: string }>().draft;
  const [draft, setDraft] = useState(typeof draftParam === 'string' ? draftParam : '');
  const [editing, setEditing] = useState<UiMessage | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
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
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const listRef = useRef<FlatList<UiMessage>>(null);

  const scrollToBottom = useCallback(() => {
    listRef.current?.scrollToEnd({ animated: true });
  }, []);

  const wasStreaming = useRef(false);
  useEffect(() => {
    if (wasStreaming.current && !session.streaming) {
      wasStreaming.current = false;
      const timer = setTimeout(scrollToBottom, 150);
      return () => clearTimeout(timer);
    }
    wasStreaming.current = session.streaming;
  }, [scrollToBottom, session.streaming]);

  useEffect(() => {
    if (session.consent) Keyboard.dismiss();
  }, [session.consent]);

  const openSource = useCallback((documentId: number, locator: number, revision?: number, end?: number) => {
    router.push({ pathname: '/document/[id]', params: {
      id: String(documentId),
      locator: String(locator),
      ...(end === undefined ? {} : { end: String(end) }),
      ...(revision === undefined ? {} : { revision: String(revision) }),
      citation: '1',
    } });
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
      try {
        await shareAsync(file.uri, { mimeType: 'application/json' });
      } finally {
        discardCachedFile(file.uri);
      }
    } catch {
      setExportError(true);
    }
  }, [session.chat, session.messages, session.mode]);

  const exportMarkdown = useCallback(async () => {
    if (!session.chat) return;
    setExportError(false);
    try {
      const lines = [`# ${session.chat.title}`, '', `Mode: ${session.mode}`, `Exported: ${new Date().toISOString()}`, ''];
      for (const message of session.messages) {
        lines.push(message.role === 'user' ? '## You' : '## Knoveliq', '', message.content.trim(), '');
        if (message.role === 'assistant' && message.evidence.length > 0) {
          lines.push(`Sources: ${message.evidence.map((entry) => `${entry.id} ${entry.documentName}${entry.locator ? ` (p. ${entry.locator})` : ''}`).join('; ')}`, '');
        }
      }
      const file = new File(Paths.cache, `knoveliq-chat-${session.chat.id}-${Date.now()}.md`);
      await file.write(lines.join('\n'));
      try {
        await shareAsync(file.uri, { mimeType: 'text/markdown' });
      } finally {
        discardCachedFile(file.uri);
      }
    } catch {
      setExportError(true);
    }
  }, [session.chat, session.messages, session.mode]);

  const submit = useCallback(() => {
    Keyboard.dismiss();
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

  const copyText = useCallback(async (text: string, label: string) => {
    if (!text.trim()) return;
    await Clipboard.setStringAsync(text);
    showToast(`${label} copied`);
  }, []);

  const startEdit = useCallback((message: UiMessage) => {
    setDraft(message.content);
    setEditing(message);
    setMenuFor(null);
  }, []);

  const undo = useCallback(async () => {
    Keyboard.dismiss();
    setEditing(null);
    try {
      const text = await session.undoLastTurn();
      if (text !== null) setDraft(text);
    } catch {
      showToast('Could not undo the last turn');
    }
  }, [session]);

  const redo = useCallback(async () => {
    Keyboard.dismiss();
    setEditing(null);
    setDraft('');
    const restored = await session.redoLastTurn();
    if (!restored) showToast('Could not redo the turn');
  }, [session]);

  if (session.chat === undefined) return <Page><Notice message="Opening chat…" /></Page>;
  if (session.chat === null) return <Page><Notice message="This chat is no longer available." /><Button label="Back to Chats" onPress={() => router.replace('/chats')} /></Page>;

  const modeLabel = session.mode === 'documents' ? 'Documents only' : session.mode === 'mixed' ? 'Mixed grounding' : 'General chat';
  const activeModelName = session.generationOptions.find((option) => option.id === session.activeGeneration)?.name ?? 'No model';
  const answeringLabel = session.destination === 'provider' && session.providerLabel ? session.providerLabel : activeModelName;
  const reduceMotion = state.status === 'ready' && state.reduceMotion;
  const sourceLabel = `${session.scopeCount} ${session.scopeCount === 1 ? 'source' : 'sources'}`;
  const chatPinned = session.chat.pinned;
  const chatId = session.chat.id;
  const sendDisabled = !session.streaming && !draft.trim();

  return <KeyboardAvoidingView style={styles.keyboard} behavior="padding">
    <Page scroll={false} contentStyle={styles.root}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <View style={styles.headerRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/chats'))} style={styles.headerIcon}>
          <Icon name="arrow-left" size={22} color={colors.textVariant} />
        </Pressable>
        <View style={styles.headerMain}>
          <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>{session.chat.title}</Text>
          <View style={styles.statusRow}>
            <Icon name={session.sealed ? 'shield-check-outline' : 'cloud-outline'} size={13} color={session.sealed ? colors.sealed : colors.open} />
            <Text style={[styles.statusSmall, { color: session.sealed ? colors.sealed : colors.open }]}>{session.sealed ? 'Sealed' : 'Open'}</Text>
            <Text style={[styles.statusSmall, { color: colors.textVariant }]}>·</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Choose model" onPress={() => setModelOpen(true)} style={styles.modelButton}>
              <Text numberOfLines={1} style={[styles.statusSmall, { color: colors.textVariant }]}>{answeringLabel}</Text>
              <Icon name="chevron-down" size={14} color={colors.textVariant} />
            </Pressable>
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Chat options" onPress={() => setOptionsOpen(true)} style={styles.headerIcon}>
          <Icon name="dots-vertical" size={20} color={colors.textVariant} />
        </Pressable>
      </View>
      <View style={styles.contextRow}>
        <Pressable accessibilityRole="button" onPress={() => (session.mode === 'general' ? undefined : setScopeOpen(true))}
          hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
          style={[styles.contextChip, { borderColor: colors.outline, backgroundColor: colors.container }]}>
          <Icon name="folder-open-outline" size={14} color={colors.accent} />
          <Text style={[styles.contextLabel, { color: colors.text }]}>{session.mode === 'general' ? 'No sources' : session.scopeCount > 0 ? sourceLabel : 'Choose sources'}</Text>
        </Pressable>
        <View style={[styles.contextChip, { borderColor: colors.outline, backgroundColor: colors.primaryContainer }]}>
          <Icon name="book-open-page-variant-outline" size={14} color={colors.sealed} />
          <Text style={[styles.contextLabel, { color: colors.sealed }]}>{modeLabel}</Text>
        </View>
      </View>
    </View>

    {session.temporary && <Notice message="Temporary chat: messages stay off this device's history. A provider may still retain any request you approve." />}
    {noteSaved && <Notice message="Answer saved to Study → Notes." />}
    {exportError && <Notice error message="Could not export this chat." />}

    <FlatList ref={listRef} style={styles.listFlex} data={session.messages} keyExtractor={(message) => message.key}
      contentContainerStyle={styles.thread} keyboardShouldPersistTaps="handled" onContentSizeChange={scrollToBottom}
      ListEmptyComponent={<View style={styles.empty}>
        <Gem size={36} />
        <Text style={[styles.emptyTitle, { color: colors.text }]}>{session.mode === 'general' ? 'Ask anything.' : 'Ask your documents.'}</Text>
        <Text style={[styles.emptyBody, { color: colors.textVariant }]}>
          {session.mode === 'general'
            ? session.sealed
              ? 'In Sealed mode every answer is generated on this device.'
              : session.providerLabel
                ? 'Your next answer can run locally or on your provider after exact approval.'
                : 'Choose a local model or provider for the next answer.'
            : session.scopeCount > 0
              ? `Grounded in ${sourceLabel}. Answers cite the passages they use.`
              : 'Choose sources for this chat, then ask a grounded question.'}
        </Text>
        {session.mode !== 'general' && session.scopeCount === 0 && <Button quiet label="Choose sources" onPress={() => setScopeOpen(true)} />}
      </View>}
      renderItem={({ item, index }) => <MessageRow message={item} health={citationHealth(item)} answeringLabel={answeringLabel}
        streaming={session.streaming && index === session.messages.length - 1}
        reduceMotion={Boolean(reduceMotion)} thinkingLabel={session.mode === 'general' ? 'Thinking…' : 'Reading your sources…'}
        onStop={session.stop} onMenu={setMenuFor} onPreview={setPreview} onEdit={startEdit}
        onCopy={() => void copyText(item.content, 'Answer')}
        onRegenerate={() => void session.regenerate()}
        onShare={() => void Share.share({ message: item.content })} />}
    />

    {session.consent && <ConsentCard consent={session.consent} expanded={payloadOpen} onToggle={() => setPayloadOpen((value) => !value)}
      onApprove={() => void session.approveSend()} onAllowChat={() => void session.approveSend(true)}
      canAllowChat={!session.temporary} onKeepOffline={session.keepOffline} />}

    {(session.canUndo || session.canRedo) && <View style={styles.historyBar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Undo last turn" disabled={!session.canUndo}
        onPress={() => void undo()}
        style={[styles.historyButton, { borderColor: colors.outline, backgroundColor: colors.containerLow }, !session.canUndo && styles.historyDisabled]}>
        <Icon name="undo" size={16} color={colors.textVariant} />
        <Text style={[styles.historyLabel, { color: colors.textVariant }]}>Undo</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Redo last turn" disabled={!session.canRedo}
        onPress={() => void redo()}
        style={[styles.historyButton, { borderColor: colors.outline, backgroundColor: colors.containerLow }, !session.canRedo && styles.historyDisabled]}>
        <Icon name="redo" size={16} color={colors.textVariant} />
        <Text style={[styles.historyLabel, { color: colors.textVariant }]}>Redo</Text>
      </Pressable>
    </View>}

    <View style={[styles.composerWrap, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      {editing && <Notice message="Editing your message. Sending replaces it and everything after it." />}
      <View style={[styles.composer, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <TextInput value={draft} onChangeText={setDraft} placeholder={editing ? 'Edit your message' : 'Ask a follow-up…'}
          accessibilityLabel="Message" placeholderTextColor={colors.textMuted} multiline
          style={[styles.input, { color: colors.text, fontSize: Math.round(14 * fontScale) }]} />
        {session.mode !== 'general' && <Pressable accessibilityRole="button" accessibilityLabel="Choose sources" onPress={() => setScopeOpen(true)} style={styles.composerAction}>
          <Icon name="paperclip" size={20} color={colors.textVariant} />
        </Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Voice input" onPress={() => router.push('/voice')} style={styles.composerAction}>
          <Icon name="microphone-outline" size={20} color={colors.textVariant} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={session.streaming ? 'Stop generating' : editing ? 'Update message' : 'Send message'}
          accessibilityState={{ disabled: sendDisabled }} disabled={sendDisabled} onPress={session.streaming ? session.stop : submit}
          style={[styles.send, sendDisabled && { backgroundColor: colors.container, borderWidth: 1, borderColor: colors.outline }]}>
          {!sendDisabled && <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="sendGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0" stopColor="#E8C987" />
                <Stop offset="1" stopColor="#C79A3B" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" rx={16} fill="url(#sendGold)" />
          </Svg>}
          <Icon name={session.streaming ? 'stop' : 'arrow-up'} size={20} color={sendDisabled ? colors.textMuted : '#1A1206'} />
        </Pressable>
      </View>
      {editing && <Pressable accessibilityRole="button" onPress={() => { setEditing(null); setDraft(''); }} hitSlop={8}>
        <Text style={[styles.cancelEdit, { color: colors.accent }]}>Cancel edit</Text>
      </Pressable>}
    </View>

    <Dialog visible={optionsOpen} title="Chat options" onClose={() => setOptionsOpen(false)}>
      {!session.temporary && <MenuRow label="Rename chat" onPress={() => {
        setOptionsOpen(false);
        setTitleDraft(session.chat?.title ?? '');
        setRenameOpen(true);
      }} />}
      {session.mode !== 'general' && <MenuRow label="Choose sources" description="Control which documents and collections this chat may use."
        onPress={() => { setOptionsOpen(false); setScopeOpen(true); }} />}
      {session.providerLabel && <MenuRow
        label={session.destination === 'provider' ? 'Answer on this device' : 'Send to provider'}
        description={session.destination === 'provider' ? 'Switch back to local generation.' : `Use ${session.providerLabel} for the next approved request.`}
        onPress={() => { session.setDestination(session.destination === 'provider' ? 'local' : 'provider'); setOptionsOpen(false); }} />}
      {session.chatGranted && <MenuRow label="Ask before each remote send"
        description="This chat can send to the provider without a preview. Turn that off." onPress={() => {
          session.revokeChatRemote();
          setOptionsOpen(false);
        }} />}
      <MenuRow label={session.persona ? `Persona · ${session.persona.name}` : 'Choose persona'} onPress={() => { setOptionsOpen(false); setPersonaOpen(true); }} />
      {session.memoryCount > 0 && <MenuRow label={`Saved memory · ${session.memoryCount}`} onPress={() => { setOptionsOpen(false); router.push('/memory'); }} />}
      <MenuRow label="Conversation branches" description="Switch between forks of this chat or start a new one." onPress={() => { setOptionsOpen(false); router.push(`/chat-branches?id=${chatId}`); }} />
      {!session.temporary && <MenuRow label={chatPinned ? 'Unpin chat' : 'Pin chat'}
        description={chatPinned ? 'Remove from the pinned list.' : 'Keep this chat at the top of Chats.'}
        onPress={() => { void session.setPinned(!chatPinned); setOptionsOpen(false); }} />}
      {!session.temporary && <MenuRow label="Archive chat" description="Move this chat out of the active list."
        onPress={() => { setOptionsOpen(false); void session.archiveChat(); }} />}
      <MenuRow label="Export chat as Markdown" onPress={() => { setOptionsOpen(false); void exportMarkdown(); }} />
      <MenuRow label="Export chat as JSON" onPress={() => { setOptionsOpen(false); void exportChat(); }} />
      {!session.temporary && <MenuRow label="Delete chat" danger onPress={() => {
        setOptionsOpen(false);
        setConfirmingDelete(true);
      }} />}
    </Dialog>

    <ConfirmDialog visible={confirmingDelete}
      title="Delete chat?"
      message="Removes this chat and its messages from this device. It cannot be undone."
      onCancel={() => setConfirmingDelete(false)}
      onConfirm={() => { setConfirmingDelete(false); void session.deleteChat(); }} />

    <Dialog visible={menuFor !== null} title="Message" onClose={() => setMenuFor(null)}>
      {menuFor?.role === 'user'
        ? <MenuRow label="Edit message" description="Replaces this message and everything after it." onPress={() => startEdit(menuFor)} />
        : <>
          <MenuRow label="Regenerate answer" onPress={() => { setMenuFor(null); void session.regenerate(); }} />
          <MenuRow label="Save answer as note" description="Adds this answer to Study → Notes." onPress={() => {
            const target = menuFor;
            setMenuFor(null);
            if (target) void session.saveAnswerAsNote(target).then((saved) => setNoteSaved(saved));
          }} />
        </>}
      <MenuRow label="Copy text" onPress={() => {
        const target = menuFor;
        setMenuFor(null);
        if (target) void copyText(target.content, 'Message');
      }} />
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
        <View style={styles.previewHeader}>
          <Chip label={preview.id} selected />
          <Text numberOfLines={1} style={[styles.previewName, { color: colors.text }]}>{preview.documentName}</Text>
        </View>
        <Text style={[styles.sourceMeta, { color: colors.textVariant }]}>Revision {preview.revision ?? 1} · Offset {preview.locator}{preview.end !== undefined ? `–${preview.end}` : ''}</Text>
        <Text style={[styles.sectionLabel, { color: colors.textVariant }]}>Indexed excerpt</Text>
        <Copy selectable>{preview.excerpt}</Copy>
        <Notice message="This is the excerpt the answer could see. Open the document to read it in context." />
        <Button label="Open at this passage" onPress={() => {
          const target = preview;
          setPreview(null);
          openSource(target.documentId, target.locator, target.revision, target.end);
        }} />
      </>}
      <Button quiet label="Close" onPress={() => setPreview(null)} />
    </Dialog>

    <Dialog visible={modelOpen} title="Answer model" onClose={() => setModelOpen(false)}>
      <Copy variant="labelSm" muted>Choose where the next answer runs. Retrieval always stays on this device.</Copy>
      <Text style={[styles.sectionLabel, { color: colors.textVariant }]}>On this device</Text>
      {session.generationOptions.length === 0 && <Copy muted>No generation model is installed. Download one in Models.</Copy>}
      {session.generationOptions.map((option) => <MenuRow key={option.id}
        label={`${session.destination === 'local' && option.id === session.activeGeneration ? '✓ ' : ''}${option.name}`}
        description={option.id}
        onPress={() => { void session.chooseGeneration(option.id); session.setDestination('local'); setModelOpen(false); }} />)}
      {session.providerLabel && <>
        <Text style={[styles.sectionLabel, { color: colors.textVariant }]}>External provider</Text>
        <MenuRow label={`${session.destination === 'provider' ? '✓ ' : ''}${session.providerLabel}`}
          description="Send the next approved request to this provider; local-only material stays excluded."
          onPress={() => { session.setDestination('provider'); setModelOpen(false); }} />
      </>}
      {!session.providerLabel && !session.sealed && <Button quiet label="Add provider" onPress={() => { setModelOpen(false); router.push('/providers'); }} />}
      <Button quiet label="Manage models" onPress={() => { setModelOpen(false); router.push('/models'); }} />
      {session.providerLabel && <Button quiet label="Manage providers" onPress={() => { setModelOpen(false); router.push('/providers'); }} />}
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
    </Page>
  </KeyboardAvoidingView>;
}

function MessageRow({ message, health, answeringLabel, streaming, reduceMotion, thinkingLabel, onStop, onMenu, onPreview, onEdit, onCopy, onRegenerate, onShare }: {
  message: UiMessage;
  health: CitationHealth;
  answeringLabel: string;
  streaming: boolean;
  reduceMotion: boolean;
  thinkingLabel: string;
  onStop: () => void;
  onMenu: (message: UiMessage) => void;
  onPreview: (entry: Evidence) => void;
  onEdit: (message: UiMessage) => void;
  onCopy: () => void;
  onRegenerate: () => void;
  onShare: () => void;
}) {
  const { colors } = useTheme();
  const isUser = message.role === 'user';
  const cited = message.evidence;
  const sources = cited.length > 0 ? cited : message.retrieved;
  const modelName = message.model ? catalogEntry(message.model)?.name ?? message.model : answeringLabel;
  const waiting = streaming && message.content.trim().length === 0;

  if (isUser) {
    return <View style={styles.userRow}>
      <View style={styles.userLine}>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit message" onPress={() => onEdit(message)} style={styles.userAction}>
          <Icon name="pencil-outline" size={16} color={colors.textVariant} />
        </Pressable>
        <Pressable accessibilityRole="button" onLongPress={() => onMenu(message)} delayLongPress={400}
          style={[styles.userBubble, { borderColor: colors.outline, backgroundColor: colors.container }]}>
          <Text selectable style={[styles.userText, { color: colors.text }]}>{message.content || '…'}</Text>
        </Pressable>
      </View>
    </View>;
  }

  return <View style={styles.aiBlock}>
    <View style={styles.aiHeader}>
      <Gem size={22} pulse={streaming && !reduceMotion} />
      <Text style={[styles.aiName, { color: colors.textVariant }]}>Knoveliq</Text>
    </View>

    {waiting
      ? <View style={styles.thinkingRow} accessibilityLiveRegion="polite" accessibilityRole="status">
        <ThinkingDots reduceMotion={reduceMotion} />
        <Text style={[styles.body, { color: colors.textVariant, flex: 1 }]}>{thinkingLabel}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Stop generating" onPress={onStop} hitSlop={8}
          style={[styles.stopButton, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
          <Icon name="stop-circle-outline" size={16} color={colors.text} />
          <Text style={[styles.stopLabel, { color: colors.text }]}>Stop</Text>
        </Pressable>
      </View>
      : <>
        <Markdown content={message.content} sources={sources} onPreview={onPreview} streaming={streaming} />

        {message.state === 'stopped' && <Text style={[styles.metaNote, { color: colors.textVariant }]}>Stopped</Text>}
        {message.state === 'failed' && <Text style={[styles.metaNote, { color: colors.error }]}>This answer could not be generated.</Text>}
        {message.unverified && <Text style={[styles.metaNote, { color: colors.textVariant }]}>Some cited labels were not in the sources and were removed.</Text>}
        {message.restricted && <Text style={[styles.metaNote, { color: colors.textVariant }]}>Contains private source content — never sent anywhere.</Text>}
        {health.stale && <Text style={[styles.metaNote, { color: colors.warning }]}>Source updated: {health.staleNames.join(', ')} changed since this answer.</Text>}
        {health.conflicting && <Text style={[styles.metaNote, { color: colors.warning }]}>This answer drew on more than one revision of {health.conflictNames.join(', ')}.</Text>}
        {cited.length === 0 && message.retrieved.length > 0 && <Text style={[styles.metaNote, { color: colors.textVariant }]}>Retrieved sources — the model may not have cited each one.</Text>}

        {sources.length > 0 && <View style={[styles.sources, { borderTopColor: colors.outline }]}>
          <Text style={[styles.sourcesLabel, { color: colors.textVariant }]}>Sources</Text>
          <View style={styles.sourceWrap}>
            {sources.map((entry) => <Pressable key={entry.id} accessibilityRole="button" accessibilityLabel={`Preview source ${entry.documentName}`}
              onPress={() => onPreview(entry)}
              style={[styles.sourceChip, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
              <Icon name="file-document-outline" size={14} color={colors.accent} />
              <Text style={[styles.sourceText, { color: colors.text }]} numberOfLines={1}>{entry.documentName}{entry.locator ? `, offset ${entry.locator}` : ''}</Text>
            </Pressable>)}
          </View>
        </View>}

        {!streaming && <View style={styles.aiFooter}>
          <Text numberOfLines={1} style={[styles.mono, { color: colors.textVariant, flex: 1 }]}>
            {message.destination === 'provider' ? 'Sent to provider' : `Answered by ${modelName}`}
          </Text>
          <View style={styles.aiActions}>
            <Pressable accessibilityRole="button" accessibilityLabel="Copy answer" onPress={onCopy} hitSlop={6} style={styles.aiAction}>
              <Icon name="content-copy" size={18} color={colors.textVariant} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Regenerate answer" onPress={onRegenerate} hitSlop={6} style={styles.aiAction}>
              <Icon name="refresh" size={18} color={colors.textVariant} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Share answer" onPress={onShare} hitSlop={6} style={styles.aiAction}>
              <Icon name="share-variant" size={18} color={colors.textVariant} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="Answer options" onPress={() => onMenu(message)} hitSlop={6} style={styles.aiAction}>
              <Icon name="dots-horizontal" size={18} color={colors.textVariant} />
            </Pressable>
          </View>
        </View>}
      </>}
  </View>;
}

function summarizePayload(body: string): { question: string; turns: number; passages: number } | null {
  try {
    const parsed = JSON.parse(body) as { messages?: { role?: string; content?: string }[] };
    const messages = Array.isArray(parsed.messages) ? parsed.messages : [];
    const userTurns = messages.filter((message) => message.role === 'user');
    const rawQuestion = userTurns[userTurns.length - 1]?.content ?? '';
    const question = rawQuestion.split('\n\nSources available for this reply:\n')[0]?.trim() ?? rawQuestion;
    const turns = messages.filter((message) => message.role === 'user' || message.role === 'assistant').length - (rawQuestion ? 1 : 0);
    const passages = (messages.map((message) => message.content ?? '').join('\n').match(/\[S\d+\]/g) ?? []).length;
    return { question, turns: Math.max(0, turns), passages };
  } catch {
    return null;
  }
}

function ConsentCard({ consent, expanded, onToggle, onApprove, onAllowChat, canAllowChat, onKeepOffline }: {
  consent: NonNullable<ReturnType<typeof useChatSession>['consent']>;
  expanded: boolean;
  onToggle: () => void;
  onApprove: () => void;
  onAllowChat: () => void;
  canAllowChat: boolean;
  onKeepOffline: () => void;
}) {
  const { colors } = useTheme();
  const summary = summarizePayload(consent.body);
  const turnLabel = summary ? `${summary.turns} ${summary.turns === 1 ? 'earlier turn' : 'earlier turns'}` : '—';
  const passageLabel = summary ? `${summary.passages} ${summary.passages === 1 ? 'passage' : 'passages'}` : '—';
  return <View style={styles.consent}>
    <Copy variant="heading">Send this request?</Copy>
    <Copy muted>Provider: {consent.providerLabel} · Model: {consent.providerModel} · {formatInfo(consent.format).label}</Copy>
    <Copy variant="mono" selectable>{consent.endpoint}</Copy>

    {summary && <View style={[styles.consentSummary, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Text style={[styles.consentSummaryTitle, { color: colors.textVariant }]}>What leaves this device</Text>
      <View style={styles.consentSummaryRow}>
        <Text style={[styles.consentSummaryLabel, { color: colors.textVariant }]}>Question</Text>
        <Text numberOfLines={2} style={[styles.consentSummaryValue, { color: colors.text }]}>{summary.question || '—'}</Text>
      </View>
      <View style={styles.consentSummaryRow}>
        <Text style={[styles.consentSummaryLabel, { color: colors.textVariant }]}>Conversation</Text>
        <Text style={[styles.consentSummaryValue, { color: colors.text }]}>{turnLabel}</Text>
      </View>
      <View style={styles.consentSummaryRow}>
        <Text style={[styles.consentSummaryLabel, { color: colors.textVariant }]}>Document passages</Text>
        <Text style={[styles.consentSummaryValue, { color: colors.text }]}>{passageLabel}</Text>
      </View>
    </View>}

    <Copy muted>Local-only material is excluded. The provider may retain the approved request; this approval covers exactly the payload shown and nothing else.</Copy>
    <Button quiet label={expanded ? 'Hide exact payload' : 'Inspect exact payload'} onPress={onToggle} />
    {expanded && <Copy variant="mono" selectable>{consent.body}</Copy>}
    <Button label="Send this request" onPress={onApprove} />
    {canAllowChat && <>
      <Copy muted>Allow only this chat and provider. Later sends skip this preview until you close Knoveliq, change the provider, or switch to Sealed.</Copy>
      <Button quiet label="Send and allow this chat" onPress={onAllowChat} />
    </>}
    <Button quiet label="Keep offline" onPress={onKeepOffline} />
  </View>;
}

function ScopeSheet({ open, chatId, onClose, onSave }: {
  open: boolean;
  chatId: number;
  onClose: () => void;
  onSave: (documentIds: number[], collectionIds: number[]) => void;
}) {
  const router = useRouter();
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [documents, setDocuments] = useState<DocumentStatus[]>([]);
  const [memberships, setMemberships] = useState<Map<number, number[]>>(new Map());
  const [selectedDocs, setSelectedDocs] = useState<number[]>([]);
  const [selectedCols, setSelectedCols] = useState<number[]>([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open || chatId === 0) return;
    setQuery('');
    let active = true;
    void (async () => {
      const [cols, docs, links, scope] = await Promise.all([
        workspace.collections.list().catch(() => [] as CollectionRow[]),
        workspace.documents.listWithStatus('').catch(() => [] as DocumentStatus[]),
        workspace.collections.membershipsAll().catch(() => [] as { collectionId: number; documentId: number }[]),
        workspace.chats.scopeEntries(chatId).catch(() => ({ documentIds: [] as number[], collectionIds: [] as number[] })),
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
      setSelectedCols(scope.collectionIds);
      setSelectedDocs(scope.documentIds);
    })();
    return () => { active = false; };
  }, [open, chatId]);

  const toggle = (list: number[], setList: (value: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((value) => value !== id) : [...list, id]);
  };

  const coveredBySelection = (documentId: number) => {
    for (const colId of selectedCols) if ((memberships.get(colId) ?? []).includes(documentId)) return true;
    return false;
  };

  const normalized = query.trim().toLowerCase();
  const matches = (value: string) => !normalized || value.toLowerCase().includes(normalized);
  const visibleCollections = collections.filter((collection) => matches(collection.name));
  const visibleDocuments = documents.filter((document) => !coveredBySelection(document.id) && matches(document.name));
  const direct = new Set(selectedDocs);
  for (const colId of selectedCols) for (const id of memberships.get(colId) ?? []) direct.add(id);
  const selectedCount = direct.size;

  return <Dialog visible={open} title="Choose sources" onClose={onClose}>
    <SearchField value={query} onChangeText={setQuery} placeholder="Search sources" />
    <ScrollView style={styles.scopeList} keyboardShouldPersistTaps="handled">
      {visibleCollections.map((collection) => <MenuRow key={collection.id}
        label={`${selectedCols.includes(collection.id) ? '✓ ' : ''}${collection.name}`}
        description={`${collection.documents} documents${collection.localOnly ? ' · Local-only' : ''}`}
        onPress={() => toggle(selectedCols, setSelectedCols, collection.id)} />)}
      {visibleDocuments.map((document) => <MenuRow key={document.id}
        label={`${selectedDocs.includes(document.id) ? '✓ ' : ''}${document.name}`}
        description={document.localOnly ? 'Local-only' : undefined}
        onPress={() => toggle(selectedDocs, setSelectedDocs, document.id)} />)}
      {collections.length === 0 && documents.length === 0 && <>
        <Copy muted>No documents yet. Import a document from the Library, then choose it here.</Copy>
        <Button quiet label="Open Library" onPress={() => { onClose(); router.push('/library'); }} />
      </>}
      {collections.length + documents.length > 0 && visibleCollections.length === 0 && visibleDocuments.length === 0 &&
        <Copy muted>{`No sources match “${query.trim()}”.`}</Copy>}
    </ScrollView>
    <Button label={selectedCount > 0 ? `Save ${selectedCount} ${selectedCount === 1 ? 'source' : 'sources'}` : 'Save sources'}
      onPress={() => onSave(selectedDocs, selectedCols)} />
    <Button quiet label="Cancel" onPress={onClose} />
  </Dialog>;
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  root: { flex: 1, padding: 0, gap: 0 },
  header: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 12, gap: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerMain: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusSmall: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  modelButton: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 1 },
  contextRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 12 },
  contextChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 4 },
  contextLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  listFlex: { flex: 1 },
  thread: { paddingHorizontal: 20, paddingVertical: 24, gap: 24 },
  empty: { alignItems: 'center', gap: 12, paddingVertical: 40 },
  emptyTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  emptyBody: { fontFamily: 'Manrope_400Regular', fontSize: 16, lineHeight: 25, textAlign: 'center' },
  userRow: { alignItems: 'flex-end' },
  userLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, maxWidth: '100%' },
  userAction: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  userBubble: { maxWidth: '82%', borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 12 },
  userText: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  aiBlock: { gap: 12 },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aiName: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  metaNote: { fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 16 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  sourceMeta: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  sources: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 8 },
  sourcesLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  sourceWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sourceChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, maxWidth: '100%' },
  sourceText: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, flexShrink: 1 },
  aiFooter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  aiActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  aiAction: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  thinkingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  stopButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, paddingHorizontal: 12, borderRadius: 9999, borderWidth: 1 },
  stopLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  consent: { marginHorizontal: 20, marginBottom: 8, gap: 8 },
  consentSummary: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 6 },
  consentSummaryTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, lineHeight: 14, letterSpacing: 0.4, textTransform: 'uppercase' },
  consentSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  consentSummaryLabel: { fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 16 },
  consentSummaryValue: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16, flex: 1, textAlign: 'right' },
  sectionLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 11, lineHeight: 14, letterSpacing: 0.4, textTransform: 'uppercase', marginTop: 4 },
  previewHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  previewName: { fontFamily: 'Fraunces_500Medium', fontSize: 16, lineHeight: 22, flexShrink: 1 },
  historyBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 2 },
  historyButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  historyDisabled: { opacity: 0.45 },
  historyLabel: { fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 16 },
  composerWrap: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12, gap: 8 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, borderWidth: 1, borderRadius: 18, paddingLeft: 16, paddingRight: 6 },
  input: { flex: 1, minWidth: 0, maxHeight: 120, fontFamily: 'Manrope_400Regular', paddingVertical: 14 },
  composerAction: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  send: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  cancelEdit: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18, paddingVertical: 4 },
  scopeList: { maxHeight: 320 },
});
