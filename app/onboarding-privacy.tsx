import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { OnboardingShell } from '@/components/onboarding';
import { Icon, Tag, type IconName } from '@/components/shell';
import { useTheme } from '@/theme';
import { PROVIDER_REQUESTS_ENABLED } from '@/pilot';

const MODES: readonly { icon: IconName; label: string; description: string; sealed?: boolean }[] = [
  { icon: 'shield-check-outline', label: 'Sealed', description: 'On-device inference; an explicit model download is the only network action.', sealed: true },
  { icon: 'router', label: 'Home', description: 'Use your own workstation over Wi-Fi.' },
  { icon: 'cloud-outline', label: 'Open', description: 'Explicitly switch to a cloud model when you need one.' },
];

export default function OnboardingPrivacy() {
  const router = useRouter();
  const { colors } = useTheme();
  const next = () => router.push('/onboarding-offline');

  return <OnboardingShell step={2} total={9} badge="Default · Sealed" title="Private by design"
    body={PROVIDER_REQUESTS_ENABLED ? 'Your documents and questions stay on your device unless you explicitly choose an online model.' : 'This local-only pilot runs everything on your device. Home and Open modes are disabled.'}
    onBack={() => router.back()} onSkip={next} onNext={next}>
    {MODES.filter((mode) => PROVIDER_REQUESTS_ENABLED || mode.sealed).map((mode) => <View key={mode.label}
      style={[styles.card, { borderColor: mode.sealed ? colors.gold : colors.outline, backgroundColor: mode.sealed ? colors.primaryContainer : colors.containerLow }]}>
      <Icon name={mode.icon} size={22} color={colors.sealed} />
      <View style={styles.cardText}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{mode.label}</Text>
          {mode.sealed && <Tag label="Default" />}
        </View>
        <Text style={[styles.body, { color: colors.textVariant }]}>{mode.description}</Text>
      </View>
    </View>)}
  </OnboardingShell>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  cardText: { flex: 1, minWidth: 0, gap: 4 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
});
