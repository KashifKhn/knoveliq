import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Notice, Page } from '@/components/atelier';
import { DetailHeader } from '@/components/shell';
import { useWorkspace } from '@/features/workspace/state';
import { textScaleFor, textSizeOptions, useTheme, type TextSize, type ThemeChoice } from '@/theme';

const THEMES = [
  { value: 'dark', label: 'Aurum Night' },
  { value: 'light', label: 'Ivory Atelier' },
  { value: 'system', label: 'System' },
] as const;

const SIZE_LABEL: Record<TextSize, string> = { regular: 'Compact', large: 'Standard', larger: 'Large' };

const DARK = { bg: '#0D0A12', border: '#2E2740', chip: '#262033', line: '#1D1826', dot: '#D8B36A', text: '#F4EFE7' };
const LIGHT = { bg: '#FAF6EF', border: '#E6DDCE', chip: '#F3EDE2', line: '#E6DDCE', dot: '#C79A3B', text: '#1B1524' };

export default function Appearance() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, changeTheme, changeTextSize } = useWorkspace();
  const [error, setError] = useState(false);
  const ready = state.status === 'ready';
  const theme = ready ? state.theme : 'system';
  const size = ready ? state.textSize : 'regular';

  async function pickTheme(value: ThemeChoice) {
    setError(false);
    try { await changeTheme(value); } catch { setError(true); }
  }

  async function pickSize(value: TextSize) {
    setError(false);
    try { await changeTextSize(value); } catch { setError(true); }
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Appearance" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />

    {error && <Notice error message="Could not save your appearance setting. Try again." />}

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Atelier theme</Text>
      <View style={styles.themes}>
        {THEMES.map((option) => {
          const selected = theme === option.value;
          return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            accessibilityLabel={option.label} onPress={() => void pickTheme(option.value)}
            style={({ pressed }) => [styles.themeCard, {
              borderColor: selected ? colors.gold : colors.outline,
              borderWidth: selected ? 2 : 1,
              backgroundColor: colors.containerLow,
              opacity: pressed ? 0.8 : 1,
            }]}>
            <ThemeSwatch kind={option.value} />
            <Text numberOfLines={2} style={[styles.themeLabel, { color: selected ? colors.accent : colors.textVariant }]}>{option.label}</Text>
          </Pressable>;
        })}
      </View>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text accessibilityRole="header" style={[styles.cardTitle, { color: colors.text }]}>Reading size</Text>
        <Text style={[styles.mono, { color: colors.accent }]}>{SIZE_LABEL[size]} ({Math.round(16 * textScaleFor(size))}px)</Text>
      </View>
      <View style={styles.sizes}>
        {textSizeOptions.map((option) => {
          const selected = size === option.value;
          return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            onPress={() => void pickSize(option.value)}
            style={[styles.sizeChip, {
              borderColor: selected ? colors.gold : colors.outline,
              backgroundColor: selected ? colors.primaryContainer : colors.container,
            }]}>
            <Text style={[styles.sizeLabel, { color: selected ? colors.sealed : colors.textVariant }]}>{SIZE_LABEL[option.value]}</Text>
          </Pressable>;
        })}
      </View>
      <Text style={[styles.preview, { color: colors.text, borderTopColor: colors.outline }]}>
        “Editorial answers rest directly on the page, with citations anchored in gold.”
      </Text>
    </View>
  </Page>;
}

function ThemeSwatch({ kind }: { kind: 'dark' | 'light' | 'system' }) {
  if (kind === 'system') {
    return <View style={[styles.swatch, { borderColor: LIGHT.border, flexDirection: 'row', padding: 0, overflow: 'hidden' }]}>
      <View style={[styles.swatchHalf, { backgroundColor: DARK.bg }]}>
        <View style={[styles.swatchDot, { backgroundColor: DARK.dot }]} />
        <View style={[styles.swatchLine, { backgroundColor: DARK.chip }]} />
      </View>
      <View style={[styles.swatchHalf, { backgroundColor: LIGHT.bg }]}>
        <View style={[styles.swatchDot, { backgroundColor: LIGHT.dot }]} />
        <View style={[styles.swatchLine, { backgroundColor: LIGHT.chip }]} />
      </View>
    </View>;
  }
  const palette = kind === 'dark' ? DARK : LIGHT;
  return <View style={[styles.swatch, { backgroundColor: palette.bg, borderColor: palette.border }]}>
    <View style={styles.swatchRow}>
      <View style={[styles.swatchDot, { backgroundColor: palette.dot }]} />
      <View style={[styles.swatchBar, { backgroundColor: palette.border }]} />
    </View>
    <View style={styles.swatchLines}>
      <View style={[styles.swatchLine, { backgroundColor: palette.chip }]} />
      <View style={[styles.swatchLine, { backgroundColor: palette.line, width: '66%' }]} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 24 },
  section: { gap: 12 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  themes: { flexDirection: 'row', gap: 8 },
  themeCard: { flex: 1, borderRadius: 20, padding: 8, alignItems: 'center', gap: 8 },
  themeLabel: { width: '100%', fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1, textAlign: 'center' },
  swatch: { width: '100%', height: 88, borderRadius: 12, borderWidth: 1, padding: 8, justifyContent: 'space-between' },
  swatchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  swatchHalf: { flex: 1, height: '100%', padding: 8, justifyContent: 'space-between' },
  swatchDot: { width: 12, height: 12, borderRadius: 6 },
  swatchBar: { width: 32, height: 6, borderRadius: 3 },
  swatchLines: { gap: 4 },
  swatchLine: { width: '100%', height: 8, borderRadius: 4 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  sizes: { flexDirection: 'row', gap: 8 },
  sizeChip: { flex: 1, minHeight: 40, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  sizeLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  preview: { fontFamily: 'Fraunces_500Medium', fontSize: 16, lineHeight: 25, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
