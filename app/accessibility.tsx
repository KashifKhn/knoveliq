import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Notice, Page } from '@/components/atelier';
import { DetailHeader, SettingsRow, Toggle } from '@/components/shell';
import { useWorkspace } from '@/features/workspace/state';
import { textScaleFor, useTheme, type TextSize } from '@/theme';

const SIZE_LABEL: Record<TextSize, string> = { regular: 'Compact', large: 'Standard', larger: 'Large' };

export default function Accessibility() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, changeReduceMotion } = useWorkspace();
  const ready = state.status === 'ready';
  const reduceMotion = ready && state.reduceMotion;
  const size = ready ? state.textSize : 'regular';

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Accessibility" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Visual &amp; motion</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.row}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Reduce motion</Text>
            <Text style={[styles.rowDescription, { color: colors.textVariant }]}>Disables the Gem pulse and non-essential animation.</Text>
          </View>
          <Toggle label="Reduce motion" value={reduceMotion}
            onChange={(value) => void changeReduceMotion(value).catch(() => undefined)} />
        </View>
        <View style={[styles.row, styles.rowBorder, { borderBottomColor: colors.outline }]}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>High-contrast borders</Text>
            <Text style={[styles.rowDescription, { color: colors.textVariant }]}>Hairline card and citation outlines stay visible in both themes.</Text>
          </View>
          <Text style={[styles.mono, { color: colors.sealed }]}>Always on</Text>
        </View>
        <SettingsRow label="Reading size" value={`${SIZE_LABEL[size]} (${Math.round(16 * textScaleFor(size))}px)`}
          onPress={() => router.push('/appearance')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Interaction &amp; audio</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.row}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Screen reader labels</Text>
            <Text style={[styles.rowDescription, { color: colors.textVariant }]}>Controls expose labels and roles for TalkBack.</Text>
          </View>
          <Text style={[styles.mono, { color: colors.sealed }]}>Enabled</Text>
        </View>
        <View style={[styles.row, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.outline }]}>
          <View style={styles.rowMain}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Citation announcements</Text>
            <Text style={[styles.rowDescription, { color: colors.textVariant }]}>Citation chips include the document name and locator in their labels.</Text>
          </View>
          <Text style={[styles.mono, { color: colors.sealed }]}>Enabled</Text>
        </View>
      </View>
    </View>

    {!ready && <Notice message="Accessibility preferences load with your workspace." />}
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 24 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 64, paddingHorizontal: 16, paddingVertical: 12 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  rowDescription: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
});
