import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Field, Notice, Page } from '@/components/atelier';
import { DetailHeader } from '@/components/shell';
import { workspace } from '@/database/workspace';
import { getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { approve, GatewayError, payloadDigest, revokeApproval, sendAuthorizedJson } from '@/privacy/gateway';
import { isAllowedEndpoint } from '@/privacy/endpoint';
import { providerSignature } from '@/privacy/provider';
import { useTheme } from '@/theme';
import { PROVIDER_REQUESTS_ENABLED } from '@/pilot';

export default function ProviderAdd() {
  const router = useRouter();
  const { colors } = useTheme();
  const { edit, kind: kindParam } = useLocalSearchParams<{ edit?: string; kind?: string }>();
  const editing = edit === '1';
  const [label, setLabel] = useState('');
  const [kind, setKind] = useState<'cloud' | 'home'>(kindParam === 'home' ? 'home' : 'cloud');
  const [baseUrl, setBaseUrl] = useState('');
  const [model, setModel] = useState('');
  const [apiKey, setApiKey] = useState('');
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
        setBaseUrl(config.baseUrl);
        setModel(config.model);
        setKeyRef(config.apiKeyRef);
      }).catch(() => setError(true));
      return;
    }
    let active = true;
    void workspace.vaults.providerKeyRef().then((ref) => {
      if (active) setKeyRef(ref);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [editing]);

  const complete = baseUrl.trim().length > 0 && model.trim().length > 0 && (editing || apiKey.trim().length > 0);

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
      const endpoint = `${baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
      const mode = kind === 'home' ? 'home' : 'cloud';
      if (!isAllowedEndpoint(endpoint, mode)) {
        throw new Error('Use HTTPS, or a private-network HTTP address for a Home server.');
      }
      const ref = keyRef || await workspace.vaults.providerKeyRef();
      if (apiKey.trim()) await setItemAsync(ref, apiKey.trim(), { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY });
      await workspace.providers.save({
        kind,
        label: label.trim() || (kind === 'cloud' ? 'Cloud provider' : 'Home server'),
        baseUrl: baseUrl.trim().replace(/\/+$/, ''),
        model: model.trim(),
        apiKeyRef: ref,
      });
      if (router.canGoBack()) router.back();
      else router.replace('/providers');
    } catch {
      setError(true);
      setMessage('The provider could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function test() {
    const key = await keyForRequest();
    if (!key) {
      setError(true);
      setMessage('Enter an API key before testing.');
      return;
    }
    const endpoint = `${baseUrl.trim().replace(/\/+$/, '')}/chat/completions`;
    const mode = kind === 'home' ? 'home' : 'cloud';
    if (!isAllowedEndpoint(endpoint, mode)) {
      setError(true);
      setMessage('Use HTTPS, or a private-network HTTP address for a Home server.');
      return;
    }
    const ref = keyRef || await workspace.vaults.providerKeyRef();
    const signature = providerSignature({
      kind,
      label: label.trim() || (kind === 'cloud' ? 'Cloud provider' : 'Home server'),
      baseUrl: baseUrl.trim().replace(/\/+$/, ''),
      model: model.trim(),
      apiKeyRef: ref,
    });
    const body = JSON.stringify({
      model: model.trim(),
      messages: [{ role: 'user', content: 'Reply with the single word: pong' }],
      max_tokens: 1,
      stream: false,
    });
    setTesting(true);
    setError(false);
    setMessage(null);
    try {
      const digest = await payloadDigest(body);
      approve({ destination: endpoint, digest, mode, providerKind: kind, configSignature: signature });
      const response = await sendAuthorizedJson({
        url: endpoint,
        body,
        headers: { Authorization: `Bearer ${key}` },
        signal: new AbortController().signal,
        mode,
        providerKind: kind,
        configSignature: signature,
        meta: { providerLabel: 'Connection test', model: model.trim() },
      });
      if (response.ok) setMessage('Endpoint reachable. The URL and key look valid.');
      else if (response.status === 401 || response.status === 403) setMessage('The provider rejected the API key.');
      else if (response.status === 404) setMessage('The endpoint was not found. Check the base URL.');
      else setMessage(`The provider returned HTTP ${response.status}.`);
    } catch (failure) {
      setError(true);
      if (failure instanceof GatewayError && failure.code === 'sealed') setMessage('Switch to Open or Home mode to test a provider.');
      else if (failure instanceof GatewayError && failure.code === 'network') setMessage('Could not reach the endpoint. Check the URL and connection.');
      else setMessage(failure instanceof Error ? failure.message : 'The connection test failed.');
    } finally {
      revokeApproval();
      setTesting(false);
    }
  }

  function confirmTest() {
    setConfirmingTest(true);
  }

  if (!PROVIDER_REQUESTS_ENABLED) return <Page contentStyle={styles.page}>
    <DetailHeader title="Add provider" onBack={() => router.canGoBack() ? router.back() : router.replace('/providers')} />
    <Notice error message="Remote providers and connection tests are disabled in this local-only pilot." />
  </Page>;

  return <KeyboardAvoidingView style={styles.flex} behavior="padding">
    <Page contentStyle={styles.page}
      overlay={<View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
        <Button label={saving ? 'Saving…' : 'Save provider'} disabled={!complete || saving} onPress={() => void save()} />
      </View>}>
    <DetailHeader title={editing ? 'Edit provider' : kind === 'home' ? 'Home server' : 'Add provider'} onBack={() => router.canGoBack() ? router.back() : router.replace('/providers')} />
    <Text style={[styles.mono, { color: kind === 'home' ? colors.homeNetwork : colors.open }]}>
      {kind === 'home' ? 'Home network · LAN API' : 'Open mode · External API'}
    </Text>

    <Field label="Provider name" value={label} onChangeText={setLabel} placeholder="e.g. OpenRouter" autoCapitalize="sentences" />
    <View style={styles.kinds}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: kind === 'cloud' }} onPress={() => setKind('cloud')}
        style={[styles.kindChip, { borderColor: kind === 'cloud' ? colors.gold : colors.outline, backgroundColor: kind === 'cloud' ? colors.primaryContainer : colors.containerLow }]}>
        <Text style={[styles.kindLabel, { color: kind === 'cloud' ? colors.sealed : colors.textVariant }]}>Cloud API</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: kind === 'home' }} onPress={() => setKind('home')}
        style={[styles.kindChip, { borderColor: kind === 'home' ? colors.gold : colors.outline, backgroundColor: kind === 'home' ? colors.primaryContainer : colors.containerLow }]}>
        <Text style={[styles.kindLabel, { color: kind === 'home' ? colors.sealed : colors.textVariant }]}>Home server</Text>
      </Pressable>
    </View>

    <Field label="API endpoint" value={baseUrl} onChangeText={setBaseUrl} placeholder="https://api.example.com/v1" />
    <Field label="Default model" value={model} onChangeText={setModel} placeholder="e.g. gpt-4o-mini" />
    <Field label="API key" value={apiKey} onChangeText={setApiKey} secure
      placeholder={editing ? 'Leave blank to keep the stored key' : 'Stored in secure device storage'} />

    <View style={styles.lockRow}>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        The key is stored with the device keystore and never included in backups. Requests are sent only after you approve the exact payload.
      </Text>
    </View>

    {message && <Notice error={error} message={message} />}

    <Button quiet label={testing ? 'Testing…' : 'Test connection'} disabled={!complete || testing} onPress={confirmTest} />

      <Text style={[styles.mono, { color: colors.textMuted }]}>OpenAI-compatible endpoints only.</Text>

    <ConfirmDialog visible={confirmingTest}
      title="Send a test request?"
      message="This sends a one-word message with no library content so the app can check the URL and key."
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
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  kinds: { flexDirection: 'row', gap: 8 },
  kindChip: { flex: 1, minHeight: 48, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  kindLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  lockRow: { gap: 4 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
