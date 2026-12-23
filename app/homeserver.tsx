import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { workspace, type ProviderConfig } from '@/database/workspace';
import { formatInfo } from '@/providers/wire';
import { useTheme } from '@/theme';

export default function HomeServer() {
  const router = useRouter();
  const { colors } = useTheme();
  const [provider, setProvider] = useState<ProviderConfig | null>(null);
  const [error, setError] = useState(false);

  const refresh = useCallback(() => {
    void workspace.providers.get().then((config) => { setProvider(config ?? null); setError(false); }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  const configured = provider?.kind === 'home';
  const info = provider ? formatInfo(provider.format ?? 'openai') : null;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Home network server" onBack={() => router.canGoBack() ? router.back() : router.replace('/providers')}
      right={<Tag label={configured && info ? info.shortLabel : 'User server'} />} />

    <View style={[styles.notice, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Icon name="router" size={20} color={colors.homeNetwork} />
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Requests go to the server you configure over HTTPS. For development, localhost, 10.0.2.2 and .local HTTP hosts are allowed. A server outside your local network is still remote disclosure; the app asks before sending an exact payload, and local-only material is excluded.
      </Text>
    </View>

    {error && <Notice error message="Could not read the provider configuration." />}

    {configured && provider && <View style={[styles.card, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <View style={styles.cardMain}>
          <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{provider.label}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={1}>{provider.model} · {info?.label}</Text>
        </View>
        <Tag label="Configured" />
      </View>
      <Text style={[styles.mono, { color: colors.text }]} numberOfLines={2} selectable>{provider.baseUrl}</Text>
      <View style={[styles.keyRow, { borderTopColor: colors.outline }]}>
        <Icon name="lock-outline" size={14} color={colors.sealed} />
        <Text style={[styles.body, { color: colors.textVariant }]}>API key stored securely on this device.</Text>
      </View>
      <Button quiet label="Edit home server" onPress={() => router.push('/provideradd?edit=1')} />
    </View>}

    {!configured && !error && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>{provider ? 'A cloud provider is active' : 'No home server configured'}</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Configure an OpenAI-compatible endpoint such as Ollama or a local inference server, or an Anthropic-compatible proxy, to use Home network mode.
      </Text>
      <Button label="Configure home server" onPress={() => router.push('/provideradd?kind=home')} />
    </View>}

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>Automatic discovery</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        LAN model discovery is not available in this build. Enter the server URL and model name directly; the app never scans your network on its own.
      </Text>
      <Pressable accessibilityRole="button" onPress={() => router.push('/providers')} style={styles.linkRow}>
        <Text style={[styles.link, { color: colors.accent }]}>All providers</Text>
        <Icon name="chevron-right" size={18} color={colors.textVariant} />
      </Pressable>
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, flex: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, flexShrink: 1 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cardMain: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  keyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 },
  link: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
});
