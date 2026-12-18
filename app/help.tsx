import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Notice, Page } from '@/components/atelier';
import { DetailHeader, SearchField, SettingsRow } from '@/components/shell';
import { useTheme } from '@/theme';
import { SUPPORT_EMAIL, WEBSITE_URL } from '@/support';

const FAQS = [
  {
    question: 'Does Sealed mode ever use the internet?',
    answer: 'No. Sealed mode is default-deny: all retrieval, OCR, WAV transcription, and GGUF inference run locally on your device. Outbound calls only occur when you explicitly approve an Open provider payload.',
  },
  {
    question: 'Why did a citation show “Source updated”?',
    answer: 'Knoveliq tracks document revisions. When you re-import a file with the same name, older answers keep their original revision chip and flag that newer text is available.',
  },
  {
    question: 'Which model size fits my Android phone?',
    answer: 'Phones with 4–6 GB RAM run Balanced 3B or SmolLM2 smoothly. Devices with 8–12 GB RAM can run Scholar 7B. Use Device Benchmark in Models to measure tokens per second on your hardware.',
  },
  {
    question: 'Can I recover a forgotten backup passphrase?',
    answer: 'No. Backups are encrypted on-device with scrypt and XChaCha20-Poly1305. Because Knoveliq has no servers or accounts, store your passphrase in a trusted password manager.',
  },
];

export default function Help() {
  const router = useRouter();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const faqs = search
    ? FAQS.filter((item) => `${item.question} ${item.answer}`.toLowerCase().includes(search))
    : FAQS;

  function support() {
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => undefined);
  }

  function website() {
    void Linking.openURL(WEBSITE_URL).catch(() => undefined);
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Help & FAQ" onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />

    <SearchField value={query} onChangeText={setQuery} placeholder="Search guides and questions" />

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Frequently asked</Text>
      {faqs.map((item) => <View key={item.question} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.question, { color: colors.text }]}>{item.question}</Text>
        <Text style={[styles.answer, { color: colors.textVariant }]}>{item.answer}</Text>
      </View>)}
      {faqs.length === 0 && <Notice message="No matching questions. Try different words." />}
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Diagnostics &amp; support</Text>
      <View style={[styles.card, styles.list, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Run device benchmark" onPress={() => router.push('/benchmark')} />
        <SettingsRow label="Inspect outbound audit log" onPress={() => router.push('/privacy')} />
        <SettingsRow label="Website" onPress={website}
          accessory={<Text style={[styles.mono, { color: colors.accent }]}>{WEBSITE_URL.replace(/^https?:\/\//, '')}</Text>} />
        <SettingsRow label="Studio support" onPress={support} last
          accessory={<Text style={[styles.mono, { color: colors.accent }]}>{SUPPORT_EMAIL}</Text>} />
      </View>
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 6 },
  question: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  answer: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
});
