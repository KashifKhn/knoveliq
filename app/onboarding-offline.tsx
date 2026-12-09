import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Gem } from '@/components/atelier';
import { OnboardingShell } from '@/components/onboarding';
import { Icon, Tag } from '@/components/shell';
import { useTheme } from '@/theme';

export default function OnboardingOffline() {
  const router = useRouter();
  const { colors } = useTheme();
  const next = () => router.push('/onboarding-knowledge');

  return <OnboardingShell step={3} total={9} badge="Sealed · Zero network" title="Intelligence offline"
    body="Run compact language models directly on your phone for answers on flights, trains or quiet desks."
    onBack={() => router.back()} onSkip={next} onNext={next}>
    <View style={[styles.hero, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Gem size={64} />
      <Tag label="On-device inference" />
    </View>
    <View style={[styles.row, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Icon name="memory" size={22} color={colors.accent} />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>Built for mobile</Text>
        <Text style={[styles.body, { color: colors.textVariant }]}>Models are sized for phone memory, and recommendations are shown before you download.</Text>
      </View>
    </View>
    <View style={[styles.row, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Icon name="lock-outline" size={22} color={colors.sealed} />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: colors.text }]}>Nothing leaves the vault</Text>
        <Text style={[styles.body, { color: colors.textVariant }]}>Prompts and drafts stay in encrypted local storage in Sealed mode.</Text>
      </View>
    </View>
  </OnboardingShell>;
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', justifyContent: 'center', gap: 16, borderWidth: 1, borderRadius: 20, paddingVertical: 32 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
});
