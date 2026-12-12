import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { OnboardingShell } from '@/components/onboarding';
import { Icon, Tag } from '@/components/shell';
import { workspace, type ProviderConfig } from '@/database/workspace';
import { useTheme } from '@/theme';
import { PROVIDER_REQUESTS_ENABLED } from '@/pilot';

export default function OnboardingProvider() {
  const router = useRouter();
  const { colors } = useTheme();
  const [provider, setProvider] = useState<ProviderConfig | null>(null);

  useEffect(() => {
    void workspace.providers.get().then((config) => setProvider(config ?? null)).catch(() => undefined);
  }, []);

  const next = () => router.push('/onboarding-download');

  return <OnboardingShell step={6} total={9} badge={PROVIDER_REQUESTS_ENABLED ? 'Optional · Open mode' : 'On-device only'} title={PROVIDER_REQUESTS_ENABLED ? 'Online provider' : 'Local-only pilot'}
    body={PROVIDER_REQUESTS_ENABLED ? 'A cloud key is optional. Knoveliq uses it only when you explicitly switch to Open mode.' : 'Remote providers and Home mode are disabled in this pilot. Everything runs on this device.'}
    onBack={() => router.back()} onSkip={next} onNext={next}>
    {!PROVIDER_REQUESTS_ENABLED && <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Icon name="shield-check-outline" size={18} color={colors.sealed} />
      <Text style={[styles.body, { color: colors.textVariant, flex: 1 }]}>Continue to set up local models and your own documents. No remote key is needed.</Text>
    </View>}
    {PROVIDER_REQUESTS_ENABLED && <View style={[styles.card, { borderColor: provider ? colors.gold : colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>{provider ? provider.label : 'No provider configured'}</Text>
        {provider && <Tag label={provider.kind === 'home' ? 'Home' : 'Cloud'} />}
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        {provider
          ? `${provider.model} · ${provider.baseUrl}`
          : 'You can add or change a provider later from Settings → Remote provider. Sealed mode never contacts one.'}
      </Text>
    </View>}
    {PROVIDER_REQUESTS_ENABLED && <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Icon name="lock-outline" size={18} color={colors.sealed} />
      <Text style={[styles.body, { color: colors.textVariant, flex: 1 }]}>
        Keys are stored with the device keystore. Each outbound request is previewed and approved, and local-only material is always excluded.
      </Text>
    </View>}
  </OnboardingShell>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderWidth: 1, borderRadius: 20, padding: 16 },
});
