import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { OnboardingShell } from '@/components/onboarding';
import { Icon, type IconName } from '@/components/shell';
import { useTheme } from '@/theme';

const OPTIONS: readonly { icon: IconName; title: string; description: string }[] = [
  { icon: 'upload-outline', title: 'Choose files', description: 'PDF, Markdown, TXT or DOCX from your device.' },
  { icon: 'camera-outline', title: 'Scan with camera', description: 'On-device OCR extracts text from printed pages.' },
];

export default function OnboardingImport() {
  const router = useRouter();
  const { colors } = useTheme();
  const next = () => router.push('/onboarding-complete');

  return <OnboardingShell step={8} total={9} badge="Optional · Indexed locally" title="First documents"
    body="Seed your library so the first answers can cite your own material."
    onBack={() => router.back()} onSkip={next} onNext={next}>
    {OPTIONS.map((option) => <View key={option.title} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Icon name={option.icon} size={22} color={colors.accent} />
      <View style={styles.cardText}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>{option.title}</Text>
        <Text style={[styles.body, { color: colors.textVariant }]}>{option.description}</Text>
      </View>
    </View>)}
    <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Import from the Library after you enter. Files are encrypted and indexed on this device; keyword search works without a model.
      </Text>
    </View>
  </OnboardingShell>;
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  cardText: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  note: { borderWidth: 1, borderRadius: 20, padding: 16 },
});
