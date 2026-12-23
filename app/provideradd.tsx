import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ConfirmDialog, Copy, Field, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Tag, type IconName } from '@/components/shell';
import { workspace } from '@/database/workspace';
import { getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { approve, GatewayError, payloadDigest, revokeApproval, sendAuthorizedJson } from '@/privacy/gateway';
import { isAllowedEndpoint } from '@/privacy/endpoint';
import { providerSignature } from '@/privacy/provider';
import { providerEndpoint } from '@/privacy/payload';
import { effectiveMode } from '@/features/workspace/mode';
import { useWorkspace } from '@/features/workspace/state';
import { API_FORMATS, formatInfo, providerHeaders, providerTestBody, type ApiFormat, type ProviderKind } from '@/providers/wire';
import { useTheme } from '@/theme';

const FORMAT_ICONS: Record<ApiFormat, IconName> = {
  openai: 'cloud-outline',
  anthropic: 'creation',
};

export default function ProviderAdd() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkspace();
  const { edit, kind: kindParam } = useLocalSearchParams<{ edit?: string; kind?: string }>();
  const editing = edit === '1';
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<ProviderKind>(kindParam === 'home' ? 'home' : 'cloud');
  const [format, setFormat] = useState<ApiFormat>('openai');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [storedKey, setStoredKey] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [testing, setTesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [keyRef, setKeyRef] = useState('');
  const [confirmingTest, setConfirmingTest] = useState(false);

  useEffect(() => {
    if (editing) {
      void workspace.providers.get().then((config) => {
        if (!config) return;
        setLabel(config.label);
        setKind(config.kind);
        setFormat(config.format ?? 'openai');
        setBaseUrl(config.baseUrl);
        setModel(config.model);
        setKeyRef(config.apiKeyRef);
        setStoredKey(true);
      }).catch(() => setError(true));
      return;
    }
    let active = true;
    void workspace.vaults.providerKeyRef().then((ref) => {
      if (active) setKeyRef(ref);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [editing]);

  const mode = kind === 'home' ? 'home' : 'cloud';
  const activeMode = state.status === 'ready' ? effectiveMode(state.mode) : 'sealed';
  const info = formatInfo(format);
  const endpoint = providerEndpoint(baseUrl, format);
  const endpointAllowed = endpoint.length > 0 && isAllowedEndpoint(endpoint, mode);
  const keyReady = apiKey.trim().length > 0 || (editing && storedKey);
  const complete = baseUrl.trim().length > 0 && model.trim().length > 0 && keyReady && endpointAllowed;
  const modeReady = activeMode === mode;

  async function keyForRequest(): Promise<string> {
    const typed = apiKey.trim();
    if (typed) return typed;
    const ref = keyRef || await workspace.vaults.providerKeyRef();
    return (await getItemAsync(ref)) ?? '';
  }

  async function save() {
    if (!complete || saving) return;
    setSaving(true);
    setError(false);
    setMessage(null);
    try {
      if (!isAllowedEndpoint(endpoint, mode)) {
        throw new Error(kind === 'home'
          ? 'Use HTTPS, or HTTP to localhost, 10.0.2.2 or a .local host for a Home server.'
          : 'Cloud providers require an HTTPS endpoint.');
      }
      const ref = keyRef || await workspace.vaults.providerKeyRef();
      if (apiKey.trim()) await setItemAsync(ref, apiKey.trim(), { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY });
      await workspace.providers.save({
        kind,
        format,
        label: label.trim() || (kind === 'cloud' ? info.shortLabel : `Home ${info.shortLabel}`),
        baseUrl: baseUrl.trim().replace(/\/+$/, ''),
        model: model.trim(),
        apiKeyRef: ref,
      });
      if (router.canGoBack()) router.back();
      else router.replace('/providers');
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof Error ? failure.message : 'The provider could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function test() {
    if (!complete) return;
    if (!modeReady) {
      setError(true);
      setMessage(`Switch to ${mode === 'home' ? 'Home network' : 'Open'} mode before testing this provider.`);
      return;
    }
    const key = await keyForRequest();
    if (!key) {
      setError(true);
      setMessage('Enter an API key before testing.');
      return;
    }
    const ref = keyRef || await workspace.vaults.providerKeyRef();
    const signature = providerSignature({
      kind,
      format,
      label: label.trim() || (kind === 'cloud' ? info.shortLabel : `Home ${info.shortLabel}`),
      baseUrl: baseUrl.trim().replace(/\/+$/, ''),
      model: model.trim(),
      apiKeyRef: ref,
      apiKey: key,
    });
    const body = providerTestBody(format, model);
    setTesting(true);
    setError(false);
    setMessage(null);
    try {
      const digest = await payloadDigest(body);
      approve({ destination: endpoint, digest, mode, providerKind: kind, configSignature: signature });
      const response = await sendAuthorizedJson({
        url: endpoint,
        body,
        headers: providerHeaders(format, key),
        signal: new AbortController().signal,
        mode,
        providerKind: kind,
        configSignature: signature,
        meta: { providerLabel: 'Connection test', model: model.trim() },
      });
      if (response.ok) setMessage(`Endpoint reachable with ${info.label}. The URL and key look valid.`);
      else if (response.status === 401 || response.status === 403) setMessage('The provider rejected the API key.');
      else if (response.status === 404) setMessage('The endpoint was not found. Check the base URL.');
      else setMessage(`The provider returned HTTP ${response.status}.`);
    } catch (failure) {
      setError(true);
      if (failure instanceof GatewayError) setMessage(failure.message);
      else setMessage(failure instanceof Error ? failure.message : 'The connection test failed.');
    } finally {
      revokeApproval();
      setTesting(false);
    }
  }

  return <KeyboardAvoidingView style={styles.flex} behavior="padding">
    <Page contentStyle={styles.page}
      overlay={<View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
        <Button label={saving ? 'Saving…' : 'Save provider'} disabled={!complete || saving} onPress={() => void save()} />
      </View>}>
    <DetailHeader title={editing ? 'Edit provider' : kind === 'home' ? 'Home server' : 'Add provider'}
      onBack={() => router.canGoBack() ? router.back() : router.replace('/providers')} />

    <Card style={styles.summary}>
      <View style={styles.summaryTop}>
        <View style={[styles.summaryIcon, { backgroundColor: colors.primaryContainer, borderColor: colors.outline }]}>
          <Icon name={kind === 'home' ? 'router' : info.value === 'anthropic' ? 'creation' : 'cloud-outline'} size={20} color={colors.sealed} />
        </View>
        <View style={styles.summaryMain}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{info.label}</Text>
          <Text style={[styles.body, { color: colors.textVariant }]}>{kind === 'home' ? 'Home network' : 'Cloud API'} · {info.auth}</Text>
        </View>
        <Tag label={kind === 'home' ? 'Home' : 'Cloud'} />
      </View>
      <Copy variant="mono" muted selectable numberOfLines={2}>{endpoint || 'Enter a base URL to see the exact request endpoint.'}</Copy>
    </Card>

    {!modeReady && <>
      <Notice message={activeMode === 'sealed'
        ? `Sealed mode blocks connection tests. Switch to ${kind === 'home' ? 'Home network' : 'Open'} mode in Settings, then return here.`
        : `This ${kind === 'home' ? 'Home server' : 'Cloud'} provider needs ${kind === 'home' ? 'Home network' : 'Open'} mode.`} />
      <Button quiet label="Change mode" onPress={() => router.push('/settings?mode=1')} />
    </>}

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>API format</Text>
      <View style={styles.formatGrid}>
        {API_FORMATS.map((entry) => {
          const selected = format === entry.value;
          return <Pressable key={entry.value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            accessibilityLabel={`${entry.label} API format`} onPress={() => setFormat(entry.value)}
            style={[styles.formatCard, {
              borderColor: selected ? colors.gold : colors.outline,
              backgroundColor: selected ? colors.primaryContainer : colors.containerLow,
            }]}>
            <Icon name={FORMAT_ICONS[entry.value]} size={20} color={selected ? colors.sealed : colors.textVariant} />
            <Text style={[styles.formatLabel, { color: selected ? colors.sealed : colors.text }]}>{entry.label}</Text>
            <Text numberOfLines={3} style={[styles.formatDescription, { color: colors.textVariant }]}>{entry.description}</Text>
          </Pressable>;
        })}
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Where it runs</Text>
      <View style={styles.kindRow}>
        <Pressable accessibilityRole="radio" accessibilityState={{ checked: kind === 'cloud' }} onPress={() => setKind('cloud')}
          style={[styles.kindCard, { borderColor: kind === 'cloud' ? colors.gold : colors.outline, backgroundColor: kind === 'cloud' ? colors.primaryContainer : colors.containerLow }]}>
          <Icon name="cloud-outline" size={18} color={kind === 'cloud' ? colors.sealed : colors.textVariant} />
          <Text style={[styles.kindLabel, { color: kind === 'cloud' ? colors.sealed : colors.text }]}>Cloud API</Text>
          <Text style={[styles.kindDescription, { color: colors.textVariant }]}>HTTPS provider</Text>
        </Pressable>
        <Pressable accessibilityRole="radio" accessibilityState={{ checked: kind === 'home' }} onPress={() => setKind('home')}
          style={[styles.kindCard, { borderColor: kind === 'home' ? colors.gold : colors.outline, backgroundColor: kind === 'home' ? colors.primaryContainer : colors.containerLow }]}>
          <Icon name="router" size={18} color={kind === 'home' ? colors.sealed : colors.textVariant} />
          <Text style={[styles.kindLabel, { color: kind === 'home' ? colors.sealed : colors.text }]}>Home server</Text>
          <Text style={[styles.kindDescription, { color: colors.textVariant }]}>HTTPS, or localhost/.local HTTP</Text>
        </Pressable>
      </View>
    </View>

    <Field label="Provider name" value={label} onChangeText={setLabel}
      placeholder={kind === 'cloud' ? `e.g. ${info.shortLabel}` : 'e.g. Study workstation'} autoCapitalize="sentences" />
    <Field label="Base URL" value={baseUrl} onChangeText={setBaseUrl}
      placeholder={kind === 'home' ? 'https://study.local/v1' : info.baseUrlPlaceholder} />
    {kind === 'cloud' && <Pressable accessibilityRole="button" accessibilityLabel={`Use ${info.shortLabel} default endpoint`}
      onPress={() => setBaseUrl(info.defaultBaseUrl)} hitSlop={8} style={styles.presetLink}>
      <Icon name="flash-outline" size={14} color={colors.accent} />
      <Text style={[styles.presetLabel, { color: colors.accent }]}>Use {info.shortLabel} default endpoint</Text>
    </Pressable>}
    <View style={styles.endpointRow}>
      <Icon name={endpointAllowed ? 'check-circle-outline' : 'alert-circle-outline'} size={16}
        color={endpointAllowed ? colors.sealed : colors.warning} />
      <Text numberOfLines={2} style={[styles.caption, { color: endpointAllowed ? colors.textVariant : colors.warning }]}>
        {endpoint
          ? `${endpointAllowed ? 'Will call' : 'Not allowed in this mode'}: ${endpoint}`
          : `Requests are sent to the ${info.label} ${format === 'anthropic' ? 'Messages' : 'Chat Completions'} endpoint.`}
      </Text>
    </View>
    <Field label="Default model" value={model} onChangeText={setModel} placeholder={info.modelPlaceholder} />
    <Field label="API key" value={apiKey} onChangeText={setApiKey} secure
      placeholder={editing && storedKey ? 'A key is stored. Leave blank to keep it.' : 'Stored in secure device storage'} />
    {editing && storedKey && <Text style={[styles.caption, { color: colors.textVariant }]}>Stored key remains in the device keystore until you replace it or remove the provider.</Text>}

    <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Icon name="lock-outline" size={16} color={colors.sealed} />
      <Text style={[styles.caption, { color: colors.textVariant, flex: 1 }]}>
        {info.label} uses {info.auth} and {info.endpoint}. Keys never enter backups. Every answer still needs exact-payload approval.
      </Text>
    </View>

    {message && <Notice error={error} message={message} />}

    <Button quiet label={testing ? 'Testing…' : 'Test connection'} disabled={!complete || testing || !modeReady} onPress={() => setConfirmingTest(true)} />
    {!modeReady && <Text style={[styles.caption, { color: colors.textVariant }]}>Save now and test after switching to {kind === 'home' ? 'Home network' : 'Open'} mode.</Text>}

    <ConfirmDialog visible={confirmingTest}
      title="Send a test request?"
      message={`This sends a one-word ${info.label} request to ${endpoint} with no library content so the app can check the URL and key.`}
      confirmLabel="Send test"
      destructive={false}
      onCancel={() => setConfirmingTest(false)}
      onConfirm={() => { setConfirmingTest(false); void test(); }} />
    </Page>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  page: { paddingTop: 8, paddingBottom: 120, gap: 16 },
  summary: { gap: 10 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  summaryIcon: { width: 44, height: 44, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  summaryMain: { flex: 1, minWidth: 0, gap: 2 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 17 },
  formatGrid: { flexDirection: 'row', gap: 10 },
  formatCard: { flex: 1, minHeight: 104, borderWidth: 1, borderRadius: 20, padding: 14, gap: 6 },
  formatLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  formatDescription: { fontFamily: 'Manrope_400Regular', fontSize: 11, lineHeight: 16 },
  kindRow: { flexDirection: 'row', gap: 10 },
  kindCard: { flex: 1, minHeight: 82, borderWidth: 1, borderRadius: 18, padding: 14, gap: 4 },
  kindLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  kindDescription: { fontFamily: 'Manrope_400Regular', fontSize: 11, lineHeight: 15 },
  endpointRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  presetLink: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 48 },
  presetLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, lineHeight: 16 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderWidth: 1, borderRadius: 16, padding: 12 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
