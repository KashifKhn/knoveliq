import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Copy, Gem, Page } from '@/components/atelier';
import { DetailHeader } from '@/components/shell';
import { useTheme } from '@/theme';

const STEPS = [
  {
    key: 'home',
    label: 'Home',
    title: 'Your privacy mode shield',
    body: 'Knoveliq starts in Sealed mode — zero app-initiated network calls. Tap the pill anytime to switch to Home LAN or Open mode, where each exact payload is approved before it leaves the device.',
  },
  {
    key: 'library',
    label: 'Library',
    title: 'An encrypted, searchable library',
    body: 'Import PDF, TXT, or Markdown, or scan a page with on-device OCR. Documents are stored as encrypted originals with keyword search that works even with no model installed.',
  },
  {
    key: 'chat',
    label: 'Chat',
    title: 'Answers grounded in your sources',
    body: 'Ask about your documents and every claim carries a resolvable source chip. Tap a chip to open the passage at its revision, and stale sources are flagged when they change.',
  },
  {
    key: 'models',
    label: 'Models',
    title: 'AI that runs on your device',
    body: 'Download a checksum-verified GGUF model to generate answers locally, or connect an OpenAI-compatible provider and approve every exact request. Local-only material is always excluded.',
  },
] as const;

export default function Tour() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const startKey = Array.isArray(params.id) ? params.id[0] : params.id;
  const startIndex = Math.max(0, STEPS.findIndex((entry) => entry.key === startKey));
  const [index, setIndex] = useState(startIndex);

  const step = STEPS[index] ?? STEPS[0];
  const isLast = index === STEPS.length - 1;

  const finish = () => router.replace('/');
  const next = () => { if (isLast) finish(); else setIndex(index + 1); };

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Product tour" onBack={() => (router.canGoBack() ? router.back() : finish())}
      right={<Text style={[styles.badge, { color: colors.sealed, backgroundColor: colors.primaryContainer, borderColor: colors.gold }]}>{`Step ${index + 1} of ${STEPS.length}`}</Text>} />

    <View style={styles.hero}>
      <Gem size={44} />
      <Text style={[styles.zone, { color: colors.textVariant }]}>{step.label}</Text>
    </View>

    <Card style={styles.card}>
      <Copy accessibilityRole="header" variant="title">{step.title}</Copy>
      <Copy muted style={styles.body}>{step.body}</Copy>

      <View style={styles.dots}>
        {STEPS.map((entry, dotIndex) => <View key={entry.key}
          style={[styles.dot, { backgroundColor: dotIndex === index ? colors.gold : colors.outline }]} />)}
      </View>

      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Skip tour" onPress={finish} hitSlop={8}>
          <Text style={[styles.skip, { color: colors.textVariant }]}>Skip</Text>
        </Pressable>
        <Button label={isLast ? 'Finish tour' : `Next: ${STEPS[index + 1]?.label ?? ''}`} onPress={next} />
      </View>
    </Card>

    <Text style={[styles.replay, { color: colors.textVariant }]}>Replay this tour anytime from Settings → About & legal → Product tour.</Text>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20, flexGrow: 1 },
  badge: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 4 },
  hero: { alignItems: 'center', gap: 8, paddingVertical: 24 },
  zone: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, letterSpacing: 1, textTransform: 'uppercase' },
  card: { gap: 16, padding: 20 },
  body: { lineHeight: 22 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'transparent', paddingTop: 8 },
  skip: { fontFamily: 'Manrope_500Medium', fontSize: 14, lineHeight: 20 },
  replay: { textAlign: 'center', fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
});
