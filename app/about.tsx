import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Copy, Gem, Page, ScreenHeader } from '@/components/atelier';
import { Icon, type IconName } from '@/components/shell';
import { modelCatalog } from '@/models/catalog';
import { useTheme } from '@/theme';
import { APP_VERSION } from '@/version';

const LICENSES: readonly { name: string; license: string }[] = [
  { name: 'llama.cpp inference engine', license: 'MIT' },
  { name: 'whisper.cpp speech engine', license: 'MIT' },
  { name: 'sqlite-vec local index', license: 'Apache 2.0' },
  { name: 'Fraunces, Manrope & JetBrains Mono', license: 'OFL 1.1' },
  ...modelCatalog.map((entry) => ({ name: entry.name, license: entry.license })),
];

export default function About() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  return <Page contentStyle={styles.page}>
    <ScreenHeader title="About Knoveliq" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />

    <View style={styles.brand}>
      <Gem size={52} />
      <Text accessibilityRole="header" style={[styles.name, { color: dark ? colors.text : colors.brandDepth }]}>Knoveliq</Text>
      <Text style={[styles.version, { color: colors.accent }]}>Version {APP_VERSION} · Android</Text>
      <Text style={[styles.tagline, { color: colors.textVariant }]}>Your knowledge. Your device. Your choice.</Text>
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Privacy by design</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.iconRow}>
          <Icon name="shield-check-outline" size={20} color={colors.sealed} />
          <Text style={[styles.body, { color: colors.text }]}>No account, no analytics and no default background network.</Text>
        </View>
        <Text style={[styles.body, { color: colors.textVariant }]}>
          Your library and keys are encrypted on this device. Sealed mode makes no app-initiated requests except a model download you start. Remote answers require approving the exact payload and destination.
        </Text>
      </View>
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Open-source licenses</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        {LICENSES.map((entry, index) => <View key={entry.name} style={[styles.licenseRow, index < LICENSES.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.outline }]}>
          <Text numberOfLines={1} style={[styles.licenseName, { color: colors.textVariant }]}>{entry.name}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>{entry.license}</Text>
        </View>)}
      </View>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Copy variant="label">On-device by default</Copy>
      <Copy muted>OCR and file-based offline voice are implemented and still need physical-device validation. Live microphone capture, TTS, encrypted device sync and the iOS release remain planned.</Copy>
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingBottom: 40, gap: 24 },
  brand: { alignItems: 'center', gap: 8, paddingTop: 8 },
  name: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  version: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  tagline: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  licenseRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  licenseName: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, flex: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
});
