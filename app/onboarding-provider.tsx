import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/atelier';
import { OnboardingShell } from '@/components/onboarding';
import { Icon, Tag } from '@/components/shell';
import { workspace, type ProviderConfig } from '@/database/workspace';
import { formatInfo } from '@/providers/wire';
import { useTheme } from '@/theme';

export default function OnboardingProvider() {
  const router = useRouter();
  const { colors } = useTheme();
  const [provider, setProvider] = useState<ProviderConfig | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    void workspace.providers.get().then((config) => {
      if (active) setProvider(config ?? null);
    }).catch(() => undefined);
    return () => { active = false; };
  }, []));

  const next = () => router.push('/onboarding-download');
  const info = provider ? formatInfo(provider.format ?? 'openai') : null;

  return <OnboardingShell step={6} total={9} title="Online provider" badge="Optional · Open or Home"
    body="A cloud key or home server is optional. Knoveliq uses it only when you explicitly switch to Open or Home network mode."
    onBack={() => router.back()} onSkip={next} onNext={next}>
    <View style={[styles.card, { borderColor: provider ? colors.gold : colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>{provider ? provider.label : 'No provider configured'}</Text>
        {provider && <Tag label={provider.kind === 'home' ? 'Home' : 'Cloud'} />}
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        {provider
          ? `${provider.model} · ${info?.label} · ${provider.baseUrl}`
          : 'Add an OpenAI-compatible or Anthropic provider now, or change it later from Settings → Remote provider. Sealed mode never contacts one.'}
      </Text>
      <Button quiet label={provider ? 'Edit provider' : 'Add provider'} onPress={() => router.push('/provideradd')} />
    </View>
    <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Icon name="lock-outline" size={18} color={colors.sealed} />
      <Text style={[styles.body, { color: colors.textVariant, flex: 1 }]}>
        Keys are stored with the device keystore. Each outbound request is previewed and approved, and local-only material is always excluded.
      </Text>
    </View>
  </OnboardingShell>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1, borderRadius: 20, padding: 16 },
});
