import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Button, Card, Copy, Dialog, Field, MenuRow, Notice, Page, ScreenHeader } from '@/components/atelier';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { workspace, type ProviderConfig } from '@/database/workspace';
import { deleteItemAsync, setItemAsync } from 'expo-secure-store';
import { getDocumentAsync } from 'expo-document-picker';
import { collectBackup, restoreBackup, type BackupData } from '@/features/backup/backup';
import { decryptBackup, encryptBackup } from '@/features/backup/crypto';
import { modelsDiskBytes } from '@/models/downloader';
import { textSizeOptions, themeOptions, type ThemeChoice } from '@/theme';
import { formatCount } from '@/format';
import { shareAsync } from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { approve, GatewayError, payloadDigest, revokeApproval, sendAuthorizedJson } from '@/privacy/gateway';
import { disableLock, isLockEnabled, setLockPin, verifyLockPin } from '@/features/lock/lock';

const MODE_HELP: Record<ExecutionMode, string> = {
  sealed: 'Everything stays on this device. The app makes no network requests.',
  cloud: 'Approved requests are sent to a cloud provider you configure. Local-only material is always excluded.',
  home: 'Approved requests are sent to your own server. A private server still receives whatever you approve.',
};

export default function Settings() {
  const { state, load, changeTheme, changeTextSize, changeMode, changeReduceMotion, setGenerationModel } = useWorkspace();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [providerOpen, setProviderOpen] = useState(false);
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [label, setLabel] = useState('Cloud provider');
  const [kind, setKind] = useState<'cloud' | 'home'>('cloud');
  const [providerMessage, setProviderMessage] = useState<string | null>(null);
  const [testMessage, setTestMessage] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [provider, setProvider] = useState<ProviderConfig | null>(null);
  const [storage, setStorage] = useState<{ documents: number; chunks: number; chats: number; messages: number; modelBytes: number } | null>(null);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);
  const [lockMode, setLockMode] = useState<'set' | 'disable'>('set');
  const [pinDraft, setPinDraft] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const [backupOpen, setBackupOpen] = useState(false);
  const [backupMode, setBackupMode] = useState<'backup' | 'restore'>('backup');
  const [backupPass, setBackupPass] = useState('');
  const [backupConfirm, setBackupConfirm] = useState('');
  const [backupText, setBackupText] = useState<string | null>(null);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);

  const reloadStorage = useCallback(() => {
    void (async () => {
      const [counts, modelBytes, config, lock] = await Promise.all([
        workspace.stats.storage().catch(() => null),
        modelsDiskBytes().catch(() => 0),
        workspace.providers.get().catch(() => undefined),
        isLockEnabled().catch(() => false),
      ]);
      if (counts) setStorage({ ...counts, modelBytes });
      setProvider(config ?? null);
      setLockEnabled(lock);
    })();
  }, []);

  useReloadOnFocus(reloadStorage);

  async function save(theme: ThemeChoice) {
    setSaving(true);
    setError(false);
    try { await changeTheme(theme); } catch { setError(true); } finally { setSaving(false); }
  }

  async function saveProvider() {
    setProviderMessage(null);
    try {
      const keyRef = 'knoveliq.provider.key.active';
      await setItemAsync(keyRef, apiKey.trim());
      const saved: ProviderConfig = {
        kind,
        label: label.trim() || (kind === 'cloud' ? 'Cloud provider' : 'Home server'),
        baseUrl: baseUrl.trim().replace(/\/+$/, ''),
        model: model.trim(),
        apiKeyRef: keyRef,
      };
      await workspace.providers.save(saved);
      setProvider(saved);
      setProviderMessage('Provider saved. The key is stored in secure device storage.');
      setProviderOpen(false);
      setApiKey('');
    } catch {
      setProviderMessage('The provider could not be saved.');
    }
  }

  async function removeProvider(config: ProviderConfig) {
    await deleteItemAsync(config.apiKeyRef).catch(() => undefined);
    await workspace.providers.clear().catch(() => undefined);
    setProvider(null);
    setProviderMessage('Provider removed. Its API key was deleted from this device.');
  }

  async function applyLock() {
    const pin = pinDraft.replace(/\D/g, '');
    if (pin.length < 4) {
      setLockMessage('Use at least 4 digits.');
      return;
    }
    if (lockMode === 'set') {
      if (pin !== pinConfirm.replace(/\D/g, '')) {
        setLockMessage('The PINs do not match.');
        return;
      }
      await setLockPin(pin);
      setLockEnabled(true);
    } else {
      if (!(await verifyLockPin(pin))) {
        setLockMessage('That PIN did not match.');
        return;
      }
      await disableLock();
      setLockEnabled(false);
    }
    setLockOpen(false);
    setPinDraft('');
    setPinConfirm('');
    setLockMessage(null);
  }

  async function createBackup() {
    if (backupPass.length < 8) {
      setBackupError(true);
      setBackupMessage('Use a passphrase of at least 8 characters.');
      return;
    }
    if (backupPass !== backupConfirm) {
      setBackupError(true);
      setBackupMessage('The passphrases do not match.');
      return;
    }
    setBackupBusy(true);
    setBackupError(false);
    setBackupMessage(null);
    try {
      const data = await collectBackup();
      const envelope = await encryptBackup(JSON.stringify(data), backupPass);
      const file = new File(Paths.cache, `knoveliq-backup-${Date.now()}.knoveliq`);
      await file.write(envelope);
      await shareAsync(file.uri, { mimeType: 'application/octet-stream' });
      setBackupOpen(false);
      setBackupPass('');
      setBackupConfirm('');
      setBackupMessage(`Encrypted backup created with ${formatCount(data.tables.documents.length, 'document')} and ${formatCount(data.tables.chats.length, 'chat')}. Keep the passphrase safe.`);
    } catch (error) {
      setBackupError(true);
      setBackupMessage(error instanceof Error ? error.message : 'The backup could not be created.');
    } finally {
      setBackupBusy(false);
    }
  }

  async function chooseRestoreFile() {
    setBackupMessage(null);
    setBackupError(false);
    try {
      const response = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: false });
      if (response.canceled) return;
      const asset = response.assets[0];
      if (!asset) {
        setBackupMessage('No backup file was returned.');
        return;
      }
      const text = await new File(asset.uri).text();
      setBackupText(text);
      setBackupPass('');
      setBackupConfirm('');
      setBackupMode('restore');
      setBackupOpen(true);
    } catch {
      setBackupError(true);
      setBackupMessage('Could not read the selected backup file.');
    }
  }

  async function doRestore() {
    if (!backupText) return;
    setBackupBusy(true);
    setBackupError(false);
    setBackupMessage(null);
    try {
      const plaintext = await decryptBackup(backupText, backupPass);
      const parsed = JSON.parse(plaintext) as BackupData;
      const summary = await restoreBackup(parsed);
      await load();
      setBackupOpen(false);
      setBackupPass('');
      setBackupConfirm('');
      setBackupText(null);
      const studyItems = summary.notes + summary.prompts + summary.cards + summary.quiz;
      const message = `Restored ${formatCount(summary.documents, 'document')}, ${formatCount(summary.chats, 'chat')} and ${formatCount(studyItems, 'study item')}.`;
      setBackupMessage(message);
      Alert.alert('Backup restored', message);
      router.replace('/');
    } catch (error) {
      setBackupError(true);
      setBackupMessage(error instanceof Error ? error.message : 'The backup could not be restored.');
    } finally {
      setBackupBusy(false);
    }
  }

  function confirmRestore() {
    Alert.alert(
      'Replace current content?',
      'Restoring replaces your current documents, chats, bookmarks and study items. Installed models and provider settings are kept.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Restore', style: 'destructive', onPress: () => void doRestore() },
      ],
    );
  }

  async function testProvider() {
    const endpoint = `${baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
    const body = JSON.stringify({
      model: model.trim(),
      messages: [{ role: 'user', content: 'Reply with the single word: pong' }],
      max_tokens: 1,
      stream: false,
    });
    setTesting(true);
    setTestMessage(null);
    try {
      const digest = await payloadDigest(body);
      approve({ destination: endpoint, body, digest });
      const response = await sendAuthorizedJson({
        url: endpoint,
        body,
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
        signal: new AbortController().signal,
        meta: { providerLabel: 'Connection test', model: model.trim() },
      });
      if (response.ok) setTestMessage('Endpoint reachable. The URL and key look valid.');
      else if (response.status === 401 || response.status === 403) setTestMessage('The provider rejected the API key.');
      else if (response.status === 404) setTestMessage('The endpoint was not found. Check the base URL.');
      else setTestMessage(`The provider returned HTTP ${response.status}.`);
    } catch (error) {
      if (error instanceof GatewayError && error.code === 'sealed') setTestMessage('Switch to Open or Home mode to test a provider.');
      else if (error instanceof GatewayError && error.code === 'network') setTestMessage('Could not reach the endpoint. Check the URL and connection.');
      else setTestMessage(error instanceof Error ? error.message : 'The connection test failed.');
    } finally {
      revokeApproval();
      setTesting(false);
    }
  }

  function confirmTest() {
    Alert.alert(
      'Send a test request?',
      'This sends a one-word message to the endpoint so the app can check the URL and key. Nothing from your library is included.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Send test', onPress: () => void testProvider() },
      ],
    );
  }

  async function exportData() {
    try {
      const [counts, chats, docs] = await Promise.all([
        workspace.stats.storage(),
        workspace.chats.list(),
        workspace.documents.listWithStatus(''),
      ]);
      const [messages, bodies] = await Promise.all([
        Promise.all(chats.map((chat) => workspace.chats.messages(chat.id))),
        Promise.all(docs.map((document) => workspace.documents.open(document.id))),
      ]);
      const payload = {
        exportedAt: new Date().toISOString(),
        app: 'Knoveliq',
        documents: docs.map((document, index) => ({
          id: document.id,
          name: document.name,
          mime: document.mime,
          localOnly: document.localOnly,
          body: bodies[index]?.body ?? '',
        })),
        chats: chats.map((chat, index) => ({ ...chat, messages: messages[index] })),
        counts,
      };
      const file = new File(Paths.cache, `knoveliq-export-${Date.now()}.json`);
      await file.write(JSON.stringify(payload, null, 2));
      await shareAsync(file.uri, { mimeType: 'application/json' });
    } catch {
      setError(true);
    }
  }

  function deleteAll() {
    Alert.alert(
      'Delete all app data',
      'This removes your documents, chats, indexes, downloaded models and keys from this device. Remote provider copies are not affected. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete everything', style: 'destructive', onPress: () => {
          void (async () => {
            try {
              await llmRelease();
              await workspace.wipe();
              await setGenerationModel(undefined);
              await changeMode('sealed');
              router.replace('/welcome');
            } catch {
              setError(true);
            }
          })();
        } },
      ],
    );
  }

  const ready = state.status === 'ready';

  return <Page>
    <ScreenHeader title="Settings" subtitle="Appearance, privacy, data and assistant." onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />

    <Copy variant="title" accessibilityRole="header">Appearance</Copy>
    {themeOptions.map(({ value, label: themeLabel }) => {
      const selected = ready && state.theme === value;
      return <Button key={value} quiet={!selected} label={selected ? `${themeLabel} · Active` : themeLabel} disabled={saving} onPress={() => void save(value)} />;
    })}
    <Copy variant="label" muted>Text size</Copy>
    <View style={styles.row}>
      {textSizeOptions.map(({ value, label }) => {
        const selected = ready && state.textSize === value;
        return <Button key={value} quiet={!selected} label={selected ? `${label} · Active` : label}
          onPress={() => void changeTextSize(value).catch(() => setError(true))} />;
      })}
    </View>
    <Copy variant="label" muted>Motion</Copy>
    <Button quiet={!(ready && state.reduceMotion)} label={ready && state.reduceMotion ? 'Reduce motion · On' : 'Reduce motion'}
      onPress={() => void changeReduceMotion(!(ready && state.reduceMotion)).catch(() => setError(true))} />
    <Copy variant="monoSm" muted>Stops the Gem shimmer and other non-essential animation.</Copy>
    {error && <Notice error message="Could not save your appearance setting. Try again." />}

    <Copy variant="title" accessibilityRole="header">Execution mode</Copy>
    {(['sealed', 'cloud', 'home'] as ExecutionMode[]).map((value) => {
      const selected = ready && state.mode === value;
      return <Card key={value} style={selected ? undefined : styles.dull}>
        <Copy variant="heading">{value === 'sealed' ? 'Sealed · Offline' : value === 'cloud' ? 'Open · Cloud AI' : 'Home network · Private server'}</Copy>
        <Copy muted>{MODE_HELP[value]}</Copy>
        <Button quiet={selected} label={selected ? 'Active' : 'Use this mode'} onPress={() => void changeMode(value)} />
      </Card>;
    })}
    {ready && state.mode !== 'sealed' && <Button label={provider ? 'Add or replace provider' : 'Configure provider'} onPress={() => { setProviderMessage(null); setTestMessage(null); setProviderOpen(true); }} />}
    {providerMessage && <Notice message={providerMessage} />}
    {provider && <Card>
      <Copy variant="heading">{provider.label}</Copy>
      <Copy muted>{provider.kind === 'home' ? 'Home server' : 'Cloud provider'} · {provider.model}</Copy>
      <Copy variant="mono" selectable>{provider.baseUrl}</Copy>
      <Button quiet label="Edit provider" onPress={() => {
        setLabel(provider.label);
        setKind(provider.kind);
        setBaseUrl(provider.baseUrl);
        setModel(provider.model);
        setApiKey('');
        setTestMessage(null);
        setProviderOpen(true);
      }} />
      <Button quiet danger label="Remove provider" onPress={() => void removeProvider(provider)} />
    </Card>}

    <Copy variant="title" accessibilityRole="header">Security</Copy>
    <Card>
      <Copy variant="heading">{lockEnabled ? 'App lock is on' : 'App lock is off'}</Copy>
      <Copy muted>Require a PIN when Knoveliq opens or returns from the background. Your library stays encrypted either way.</Copy>
      <Button quiet label={lockEnabled ? 'Disable app lock' : 'Set app lock'} onPress={() => {
        setLockMode(lockEnabled ? 'disable' : 'set');
        setPinDraft('');
        setPinConfirm('');
        setLockMessage(null);
        setLockOpen(true);
      }} />
    </Card>

    <Copy variant="title" accessibilityRole="header">Storage</Copy>
    {storage && <Card>
      <Copy muted>{formatCount(storage.documents, 'document')} · {formatCount(storage.chunks, 'indexed passage', 'indexed passages')}</Copy>
      <Copy muted>{formatCount(storage.chats, 'chat')} · {formatCount(storage.messages, 'message')}</Copy>
      <Copy muted>Models on device: {Math.round(storage.modelBytes / (1024 * 1024))} MB</Copy>
      <Button quiet label="Run device benchmark" onPress={() => router.push('/benchmark')} />
    </Card>}

    <Copy variant="title" accessibilityRole="header">Assistant</Copy>
    <MenuRow label="Personas" description="Saved instructions you can attach to any chat." onPress={() => router.push('/personas')} />
    <MenuRow label="Memory" description="Facts you choose to remember. Inspectable, editable and excluded until you approve a request." onPress={() => router.push('/memory')} />
    <MenuRow label="Generation settings" description="Temperature, top-p and maximum answer length for on-device replies." onPress={() => router.push('/generation')} />
    <MenuRow label="Knowledge map" description="See how documents connect to collections." onPress={() => router.push('/graph')} />
    <MenuRow label="Compare models" description="Run the same prompt on two installed on-device models." onPress={() => router.push('/compare')} />
    <MenuRow label="Voice transcription" description="Transcribe WAV audio on-device with whisper.cpp." onPress={() => router.push('/voice')} />

    <Copy variant="title" accessibilityRole="header">Study</Copy>
    <MenuRow label="Saved prompts, notes, flashcards and quiz" description="Personal study material stored only on this device." onPress={() => router.push('/study')} />

    <Copy variant="title" accessibilityRole="header">Privacy</Copy>
    <MenuRow label="Outbound audit log" description="A local record of provider request attempts and blocks. No content is stored." onPress={() => router.push('/privacy')} />

    <Copy variant="title" accessibilityRole="header">Your data</Copy>
    <MenuRow label="Export library and chats" description="Writes a JSON file you control with document text and chats. Original file bytes are not included." onPress={() => void exportData()} />
    <MenuRow label="Encrypted backup" description="Passphrase-protected .knoveliq file with documents, chats, bookmarks and study items. The passphrase is never stored." onPress={() => {
      setBackupMode('backup');
      setBackupPass('');
      setBackupConfirm('');
      setBackupMessage(null);
      setBackupError(false);
      setBackupOpen(true);
    }} />
    <MenuRow label="Restore encrypted backup" description="Replaces current content from a .knoveliq file. Models and provider settings are kept." onPress={() => void chooseRestoreFile()} />
    {backupMessage && !backupOpen && <Notice error={backupError} message={backupMessage} />}
    <MenuRow label="Delete all app data" danger description="Documents, chats, indexes, models and keys are removed from this device." onPress={deleteAll} />

    <Card>
      <Copy variant="heading">About</Copy>
      <Copy muted>Knoveliq 0.1.0 · Local-first personal AI workspace.</Copy>
      <Copy muted>Fonts: Fraunces, Manrope, JetBrains Mono (bundled). Models: catalog entries show their licenses. No analytics, no accounts, no background network.</Copy>
      <Button quiet label="Open About" onPress={() => router.push('/about')} />
    </Card>

    <Dialog visible={providerOpen} title="Configure provider" onClose={() => setProviderOpen(false)}>
      <Field label="Name" value={label} onChangeText={setLabel} autoCapitalize="sentences" />
      <View style={styles.row}>
        <Button quiet={kind !== 'cloud'} label="Cloud" onPress={() => setKind('cloud')} />
        <Button quiet={kind !== 'home'} label="Home server" onPress={() => setKind('home')} />
      </View>
      <Field label="Endpoint base URL" value={baseUrl} onChangeText={setBaseUrl} placeholder="https://api.example.com/v1" />
      <Field label="Model name" value={model} onChangeText={setModel} placeholder="e.g. gpt-4o-mini" />
      <Field label="API key" value={apiKey} onChangeText={setApiKey} secure placeholder="Stored in secure device storage" />
      <Copy muted>Only OpenAI-compatible endpoints. Requests are sent only after you approve the exact payload for each request.</Copy>
      <Button quiet label={testing ? 'Testing…' : 'Test connection'} disabled={!baseUrl.trim() || !model.trim() || !apiKey.trim() || testing} onPress={confirmTest} />
      {testMessage && <Notice message={testMessage} />}
      <Button label="Save provider" disabled={!baseUrl.trim() || !model.trim() || !apiKey.trim()} onPress={() => void saveProvider()} />
      <Button quiet label="Cancel" onPress={() => setProviderOpen(false)} />
    </Dialog>

    <Dialog visible={lockOpen} title={lockMode === 'set' ? 'Set app lock' : 'Disable app lock'} onClose={() => setLockOpen(false)}>
      <Field label={lockMode === 'set' ? 'New PIN' : 'Current PIN'} value={pinDraft} onChangeText={setPinDraft} secure placeholder="4–8 digits" />
      {lockMode === 'set' && <Field label="Confirm PIN" value={pinConfirm} onChangeText={setPinConfirm} secure placeholder="Repeat PIN" />}
      {lockMessage && <Notice error message={lockMessage} />}
      <Button label={lockMode === 'set' ? 'Enable lock' : 'Disable lock'} onPress={() => void applyLock()} />
      <Button quiet label="Cancel" onPress={() => setLockOpen(false)} />
    </Dialog>

    <Dialog visible={backupOpen} title={backupMode === 'backup' ? 'Encrypted backup' : 'Restore backup'}
      onClose={() => { setBackupOpen(false); setBackupText(null); }}>
      <Copy muted>{backupMode === 'backup'
        ? 'Choose a passphrase. It is never stored; without it the backup cannot be opened.'
        : 'Enter the passphrase used to create this backup.'}</Copy>
      <Field label="Passphrase" value={backupPass} onChangeText={setBackupPass} secure placeholder="At least 8 characters" />
      {backupMode === 'backup' && <Field label="Confirm passphrase" value={backupConfirm} onChangeText={setBackupConfirm} secure placeholder="Repeat passphrase" />}
      {backupMessage && <Notice error={backupError} message={backupMessage} />}
      <Button label={backupBusy ? 'Working…' : backupMode === 'backup' ? 'Create backup' : 'Restore'}
        disabled={backupBusy || backupPass.length === 0}
        onPress={backupMode === 'backup' ? () => void createBackup() : confirmRestore} />
      <Button quiet label="Cancel" onPress={() => { setBackupOpen(false); setBackupText(null); }} />
    </Dialog>
  </Page>;
}

function useReloadOnFocus(reload: () => void) {
  useFocusEffect(useCallback(() => { reload(); return () => undefined; }, [reload]));
}

async function llmRelease() {
  const { releaseAllEngines } = await import('@/engines/llm');
  await releaseAllEngines().catch(() => undefined);
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  dull: { opacity: 0.75 },
});
