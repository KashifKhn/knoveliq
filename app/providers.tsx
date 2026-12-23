import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ConfirmDialog, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { workspace, type ProviderConfig } from '@/database/workspace';
import { deleteItemAsync } from 'expo-secure-store';
import { providerEndpoint } from '@/privacy/payload';
import { clearChatConsents } from '@/privacy/chat-consent';
import { revokeApproval } from '@/privacy/gateway';
import { formatInfo } from '@/providers/wire';
import { useTheme } from '@/theme';

export default function Providers() {
  const router = useRouter();
  const { colors } = useTheme();
  const [provider, setProvider] = useState<ProviderConfig | null>(null);
  const [error, setError] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  const refresh = useCallback(() => {
    void workspace.providers.get().then((config) => { setProvider(config ?? null); setError(false); }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  function remove() {
    if (!provider) return;
    void (async () => {
      clearChatConsents();
      revokeApproval();
      await deleteItemAsync(provider.apiKeyRef).catch(() => undefined);
      await workspace.providers.clear().catch(() => setError(true));
      refresh();
    })();
  }

  const info = provider ? formatInfo(provider.format ?? 'openai') : null;
  const endpoint = provider ? providerEndpoint(provider.baseUrl, provider.format ?? 'openai') : '';

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Providers & API keys" onBack={() => router.canGoBack() ? router.back() : router.replace('/models')} />

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Connected</Text>
      {error && <Notice error message="Could not read the provider configuration." />}
      {!provider && !error && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>No provider configured</Text>
        <Text style={[styles.body, { color: colors.textVariant }]}>Add an OpenAI-compatible or Anthropic provider to use Open or Home network mode. Sealed mode never contacts one.</Text>
      </View>}
      {provider && info && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.cardTop}>
          <View style={styles.cardMain}>
            <Icon name={provider.kind === 'home' ? 'router' : info.value === 'anthropic' ? 'creation' : 'cloud-outline'} size={20}
              color={provider.kind === 'home' ? colors.homeNetwork : colors.open} />
            <View style={styles.cardText}>
              <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{provider.label}</Text>
              <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={1}>{provider.model} · {info.label}</Text>
            </View>
          </View>
          <Tag label={provider.kind === 'home' ? 'Home' : 'Cloud'} />
        </View>
        <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={2}>{endpoint}</Text>
        <Text style={[styles.body, { color: colors.textVariant }]} numberOfLines={2}>
          {provider.kind === 'home' ? 'Home network · private server' : 'Open · Cloud AI'} · {info.auth}
        </Text>
        <View style={[styles.keyRow, { borderTopColor: colors.outline }]}>
          <Icon name="lock-outline" size={14} color={colors.sealed} />
          <Text style={[styles.body, { color: colors.textVariant, flex: 1 }]}>API key stored securely on this device.</Text>
        </View>
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${provider.label}`} onPress={() => router.push('/provideradd?edit=1')}
            style={[styles.outlineButton, styles.actionCell, { borderColor: colors.outline }]}>
            <Text style={[styles.outlineLabel, { color: colors.text }]}>Edit</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${provider.label}`} onPress={() => setConfirmingRemove(true)}
            style={[styles.outlineButton, styles.actionCell, { borderColor: colors.outline }]}>
            <Text style={[styles.outlineLabel, { color: colors.error }]}>Remove</Text>
          </Pressable>
        </View>
      </View>}
    </View>

    <Pressable accessibilityRole="button" accessibilityLabel="Add provider" onPress={() => router.push('/provideradd')}
      style={({ pressed }) => [styles.addCard, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
      <View style={styles.addMain}>
        <Icon name="plus" size={20} color={colors.accent} />
        <View style={styles.cardText}>
          <Text style={[styles.addTitle, { color: colors.text }]}>Add provider</Text>
          <Text style={[styles.body, { color: colors.textVariant }]}>OpenAI-compatible or Anthropic, cloud or home server.</Text>
        </View>
      </View>
      <Icon name="chevron-right" size={20} color={colors.textVariant} />
    </Pressable>

    <Pressable accessibilityRole="button" accessibilityLabel="Home network server" onPress={() => router.push('/homeserver')}
      style={({ pressed }) => [styles.addCard, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
      <View style={styles.addMain}>
        <Icon name="router" size={20} color={colors.homeNetwork} />
        <View style={styles.cardText}>
          <Text style={[styles.addTitle, { color: colors.text }]}>Home network server</Text>
          <Text style={[styles.body, { color: colors.textVariant }]}>Send approved requests to your configured server.</Text>
        </View>
      </View>
      <Icon name="chevron-right" size={20} color={colors.textVariant} />
    </Pressable>

    <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Text style={[styles.eyebrow, { color: colors.accent }]}>HOW IT WORKS</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Providers are used only when you approve an exact request in Open or Home network mode. Sealed mode blocks every outbound request, and local-only documents are always excluded.
      </Text>
    </View>

    <Text style={[styles.mono, { color: colors.textMuted }]}>Keys are stored with the device keystore and are never included in backups.</Text>

    <ConfirmDialog visible={confirmingRemove}
      title="Remove provider?"
      message="Its API key is deleted from this device. Approved requests will stop working until you add a provider again."
      confirmLabel="Remove"
      onCancel={() => setConfirmingRemove(false)}
      onConfirm={() => { setConfirmingRemove(false); remove(); }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  cardText: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  actions: { flexDirection: 'row', gap: 8 },
  actionCell: { flex: 1 },
  outlineButton: { minHeight: 48, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  outlineLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
  addCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  addMain: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, flex: 1, minWidth: 0 },
  addTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  note: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  eyebrow: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
});
