import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Page } from '@/components/atelier';
import { DetailHeader, Icon, SettingsRow } from '@/components/shell';
import { useTheme } from '@/theme';

const SECTIONS = [
  {
    title: '1. Data stored on your device',
    body: 'Imported PDFs, notes, OCR scans, vector indexes, and chat threads are stored in an encrypted local vault on your device. Knoveliq has no cloud account requirement and never uploads your library in the background.',
  },
  {
    title: '2. Sealed, Open & Home modes',
    body: 'In Sealed mode, inference and search run on your phone with no background network requests. A model download you explicitly start is the only network action. Open and Home network modes are available when you configure a provider: Home requests go to your chosen server, and Open requests go to your chosen cloud endpoint. Every remote request is previewed and approved exactly, and local-only material is excluded before preview.',
  },
  {
    title: '3. No analytics or tracking',
    body: 'We do not embed advertising SDKs, behavioral analytics, or crash-dump telemetry that captures document text. Optional diagnostic logs are stored locally and shared only when you manually export them.',
  },
  {
    title: '4. Your rights & deletion',
    body: 'You can export your documents and chats in open Markdown and JSON formats or erase all local keys and indexes at any time from Settings.',
  },
];

export default function PrivacyPolicy() {
  const router = useRouter();
  const { colors } = useTheme();

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Privacy Policy" onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.introTop}>
        <View style={[styles.pledge, { borderColor: colors.outline, backgroundColor: colors.primaryContainer }]}>
          <Icon name="lock-outline" size={14} color={colors.sealed} />
          <Text style={[styles.pledgeLabel, { color: colors.sealed }]}>Zero-telemetry pledge</Text>
        </View>
        <Text style={[styles.mono, { color: colors.textVariant }]}>Updated Mar 2026</Text>
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Knoveliq is built on a simple rule: your documents, conversations, and local embeddings belong exclusively to you and remain on your device unless you explicitly choose an Open or Home network route.
      </Text>
    </View>

    {SECTIONS.map((section) => <View key={section.title} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>{section.body}</Text>
    </View>)}

    <View style={[styles.card, styles.list, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <SettingsRow label="Open Privacy Center" onPress={() => router.push('/privacy')} />
      <SettingsRow label="Terms & Conditions" onPress={() => router.push('/terms')} last />
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  introTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  pledge: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 5 },
  pledgeLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 12, lineHeight: 16, letterSpacing: 0.1 },
  sectionTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
});
