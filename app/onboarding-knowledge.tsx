import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { OnboardingShell } from '@/components/onboarding';
import { Icon, Tag, type IconName } from '@/components/shell';
import { useTheme } from '@/theme';

const FORMATS: readonly { icon: IconName; label: string }[] = [
  { icon: 'file-pdf-box', label: 'PDF' },
  { icon: 'file-document-outline', label: 'Notes' },
  { icon: 'camera-outline', label: 'OCR' },
];

export default function OnboardingKnowledge() {
  const router = useRouter();
  const { colors } = useTheme();
  const next = () => router.push('/onboarding-compatibility');

  return <OnboardingShell step={4} total={9} badge="Grounded citations" title="Your own library"
    body="Organize PDFs, Markdown and scanned pages into collections, then ask questions with verifiable citations."
    onBack={() => router.back()} onSkip={next} onNext={next}>
    <View style={[styles.example, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.exampleTop}>
        <Text style={[styles.mono, { color: colors.accent }]}>Example citation</Text>
        <Tag label="p. 14 · Notes" />
      </View>
      <Text style={[styles.body, { color: colors.text }]}>
        Every answer cites exact passages from your files. When a source is missing, keyword search still finds it offline.
      </Text>
      <View style={[styles.exampleFooter, { borderTopColor: colors.outline }]}>
        <Icon name="text-search" size={16} color={colors.sealed} />
        <Text style={[styles.mono, { color: colors.textVariant }]}>Indexed locally on import</Text>
      </View>
    </View>
    <View style={styles.formats}>
      {FORMATS.map((format) => <View key={format.label} style={[styles.format, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Icon name={format.icon} size={20} color={colors.accent} />
        <Text style={[styles.mono, { color: colors.text }]}>{format.label}</Text>
      </View>)}
    </View>
  </OnboardingShell>;
}

const styles = StyleSheet.create({
  example: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  exampleTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  exampleFooter: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  formats: { flexDirection: 'row', gap: 8 },
  format: { flex: 1, alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 20, paddingVertical: 16 },
});
