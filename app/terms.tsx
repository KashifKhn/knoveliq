import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Page } from '@/components/atelier';
import { DetailHeader, SettingsRow } from '@/components/shell';
import { useTheme } from '@/theme';

const SECTIONS = [
  {
    title: '1. Ownership of your knowledge',
    body: 'You retain 100% ownership and copyright over every document, note, flashcard, and AI-assisted draft created inside Knoveliq. We claim no license to train models on your personal library.',
  },
  {
    title: '2. Local & external models',
    body: 'On-device models are distributed under their respective open-weight licenses. When you enable Open mode with a third-party API key, that provider’s terms govern requests you explicitly send.',
  },
  {
    title: '3. Accuracy & citations',
    body: 'Knoveliq grounds answers with source citations to help you verify claims, but language models can still err. Always review cited passages before making legal, medical, or financial decisions.',
  },
  {
    title: '4. Backups & device security',
    body: 'Because Knoveliq does not store your data on remote servers, lost devices or forgotten vault passphrases cannot be recovered by support. We recommend periodic encrypted exports.',
  },
];

export default function Terms() {
  const router = useRouter();
  const { colors } = useTheme();

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Terms & Conditions" onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.introTop}>
        <Text style={[styles.agreement, { color: colors.text }]}>Workspace Agreement</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>v2.1 · Mar 2026</Text>
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        By using Knoveliq on your device, you agree to these plain-language terms governing local software licensing, optional external providers, and content ownership.
      </Text>
    </View>

    {SECTIONS.map((section) => <View key={section.title} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>{section.body}</Text>
    </View>)}

    <View style={[styles.card, styles.list, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <SettingsRow label="Privacy Policy" onPress={() => router.push('/privacy-policy')} />
      <SettingsRow label="About Us" onPress={() => router.push('/about-us')} last />
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  introTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  agreement: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  sectionTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
});
