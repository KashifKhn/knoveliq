import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Dialog, Divider, Field, MenuRow, Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader, Icon, SettingsRow, TabsPill } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { workspace, type ProviderConfig } from '@/database/workspace';
import { deleteItemAsync, setItemAsync } from 'expo-secure-store';
import { modelsDiskBytes } from '@/models/downloader';
import { useTheme, type TextSize, type ThemeChoice } from '@/theme';
import { formatCount } from '@/format';
import { Paths } from 'expo-file-system';
import { approve, GatewayError, payloadDigest, revokeApproval, sendAuthorizedJson } from '@/privacy/gateway';
import { isLockEnabled } from '@/features/lock/lock';

const MODE_HELP: Record<ExecutionMode, string> = {
  sealed: 'Everything stays on this device. The app makes no network requests.',
  cloud: 'Approved requests are sent to a cloud provider you configure. Local-only material is always excluded.',
  home: 'Approved requests are sent to your own server. A private server still receives whatever you approve.',
};

const MODE_LABEL: Record<ExecutionMode, string> = {
  sealed: 'Sealed',
  cloud: 'Open · Cloud AI',
  home: 'Home network',
};

const TEXT_LABEL: Record<TextSize, string> = {
  regular: 'Compact (16sp)',
  large: 'Standard (18sp)',
  larger: 'Large (21sp)',
};

const THEME_TABS = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'System' },
] as const;

const GB = 1024 * 1024 * 1024;

export default function Settings() {
  const { state, changeTheme, changeMode } = useWorkspace();
  const router = useRouter();
  const { colors } = useTheme();
  const [error, setError] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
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
  const [disk, setDisk] = useState<{ used: number; total: number } | null>(null);
  const [lockEnabled, setLockEnabled] = useState(false);

  const reload = useCallback(() => {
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
    try {
      const total = Paths.totalDiskSpace;
      setDisk({ used: Math.max(0, total - Paths.availableDiskSpace), total });
    } catch {
      setDisk(null);
    }
  }, []);

  useFocusEffect(useCallback(() => { reload(); return () => undefined; }, [reload]));

  async function saveTheme(theme: ThemeChoice) {
    setError(false);
    try { await changeTheme(theme); } catch { setError(true); }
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
    } catch (failure) {
      if (failure instanceof GatewayError && failure.code === 'sealed') setTestMessage('Switch to Open or Home mode to test a provider.');
      else if (failure instanceof GatewayError && failure.code === 'network') setTestMessage('Could not reach the endpoint. Check the URL and connection.');
      else setTestMessage(failure instanceof Error ? failure.message : 'The connection test failed.');
    } finally {
      revokeApproval();
      setTesting(false);
    }
  }

  function confirmTest() {
    Alert.alert('Send a test request?', 'This sends a one-word message to the endpoint so the app can check the URL and key. Nothing from your library is included.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send test', onPress: () => void testProvider() },
    ]);
  }

  function openProvider() {
    setProviderMessage(null);
    setTestMessage(null);
    setLabel(provider?.label ?? 'Cloud provider');
    setKind(provider?.kind ?? 'cloud');
    setBaseUrl(provider?.baseUrl ?? '');
    setModel(provider?.model ?? '');
    setApiKey('');
    setProviderOpen(true);
  }

  const ready = state.status === 'ready';
  const mode: ExecutionMode = ready ? state.mode : 'sealed';
  const usedGB = disk ? (disk.used / GB).toFixed(1) : '—';
  const totalGB = disk ? Math.max(1, Math.round(disk.total / GB)) : 12;
  const modelGB = storage ? (storage.modelBytes / GB).toFixed(1) : '0.0';

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Settings" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
    {error && <Notice error message="Could not save your setting. Try again." />}

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Appearance</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.segmentPad}>
          <TabsPill options={THEME_TABS} value={ready ? state.theme : 'system'} onChange={(value) => void saveTheme(value as ThemeChoice)} />
        </View>
        <Divider />
        <SettingsRow label="Text size" value={ready ? TEXT_LABEL[state.textSize] : TEXT_LABEL.regular} onPress={() => router.push('/appearance')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Storage</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Open storage breakdown" onPress={() => router.push('/storage')}
        style={({ pressed }) => [styles.card, styles.storageCard, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.8 : 1 }]}>
        <View style={styles.storageTop}>
          <Text style={[styles.rowTitle, { color: colors.text }]}>Workspace total</Text>
          <View style={styles.storageRight}>
            <Text style={[styles.mono, { color: colors.textVariant }]}>{usedGB} / {totalGB} GB</Text>
            <Icon name="chevron-right" size={18} color={colors.textVariant} />
          </View>
        </View>
        <Progress value={disk?.used ?? 0} total={disk?.total ?? 1} />
        <Text style={[styles.caption, { color: colors.textVariant }]} numberOfLines={1}>
          Models {modelGB} GB · Library {formatCount(storage?.documents ?? 0, 'doc')} · Chats {formatCount(storage?.chats ?? 0, 'chat')}
        </Text>
      </Pressable>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <SettingsRow label="Privacy Center" onPress={() => router.push('/privacy')} />
      <SettingsRow label="Backup and export" onPress={() => router.push('/backupexport')} />
      <SettingsRow label="Accessibility" onPress={() => router.push('/accessibility')} />
      <SettingsRow label="About & licenses" value="v0.1.0 · Android" onPress={() => router.push('/about')} last />
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Workspace</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Execution mode" value={MODE_LABEL[mode]} onPress={() => setModeOpen(true)} />
        {mode !== 'sealed' && <SettingsRow label="Remote provider" value={provider?.label ?? 'Not configured'} onPress={openProvider} />}
        <SettingsRow label="App lock" value={lockEnabled ? 'On' : 'Off'} onPress={() => router.push('/applock')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Assistant</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Personas" onPress={() => router.push('/personas')} />
        <SettingsRow label="Memory" onPress={() => router.push('/memory')} />
        <SettingsRow label="Generation settings" onPress={() => router.push('/generation')} />
        <SettingsRow label="Knowledge map" onPress={() => router.push('/graph')} />
        <SettingsRow label="Compare models" onPress={() => router.push('/compare')} />
        <SettingsRow label="Voice transcription" onPress={() => router.push('/voice')} />
        <SettingsRow label="Study tools" onPress={() => router.push('/study')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Your data</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Backup, export & restore" onPress={() => router.push('/backupexport')} />
        <SettingsRow label="Storage breakdown" onPress={() => router.push('/storage')} />
        <SettingsRow label="Device benchmark" onPress={() => router.push('/benchmark')} />
        <SettingsRow label="Delete all app data" danger onPress={() => router.push('/deletedata')} last />
      </View>
    </View>

    {providerMessage && <Notice message={providerMessage} />}

    <Dialog visible={modeOpen} title="Execution mode" onClose={() => setModeOpen(false)}>
      {(['sealed', 'cloud', 'home'] as ExecutionMode[]).map((value) => <MenuRow key={value}
        label={`${mode === value ? '✓ ' : ''}${MODE_LABEL[value]}`} description={MODE_HELP[value]}
        onPress={() => { void changeMode(value); setModeOpen(false); }} />)}
      {mode !== 'sealed' && <MenuRow label={provider ? 'Manage provider' : 'Configure provider'}
        onPress={() => { setModeOpen(false); openProvider(); }} />}
      <Button quiet label="Close" onPress={() => setModeOpen(false)} />
    </Dialog>

    <Dialog visible={providerOpen} title="Configure provider" onClose={() => setProviderOpen(false)}>
      <Field label="Name" value={label} onChangeText={setLabel} autoCapitalize="sentences" />
      <View style={styles.row}>
        <Button quiet={kind !== 'cloud'} label="Cloud" onPress={() => setKind('cloud')} />
        <Button quiet={kind !== 'home'} label="Home server" onPress={() => setKind('home')} />
      </View>
      <Field label="Endpoint base URL" value={baseUrl} onChangeText={setBaseUrl} placeholder="https://api.example.com/v1" />
      <Field label="Model name" value={model} onChangeText={setModel} placeholder="e.g. gpt-4o-mini" />
      <Field label="API key" value={apiKey} onChangeText={setApiKey} secure placeholder="Stored in secure device storage" />
      <Text style={[styles.caption, { color: colors.textVariant }]}>Only OpenAI-compatible endpoints. Requests are sent only after you approve the exact payload for each request.</Text>
      <Button quiet label={testing ? 'Testing…' : 'Test connection'} disabled={!baseUrl.trim() || !model.trim() || !apiKey.trim() || testing} onPress={confirmTest} />
      {testMessage && <Notice message={testMessage} />}
      {providerMessage && <Notice message={providerMessage} />}
      <Button label="Save provider" disabled={!baseUrl.trim() || !model.trim() || !apiKey.trim()} onPress={() => void saveProvider()} />
      {provider && <Button quiet danger label="Remove provider" onPress={() => { void removeProvider(provider); setProviderOpen(false); }} />}
      <Button quiet label="Cancel" onPress={() => setProviderOpen(false)} />
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  segmentPad: { padding: 12 },
  storageCard: { padding: 16, gap: 8 },
  storageTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  storageRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  rowTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  row: { flexDirection: 'row', gap: 10 },
});
