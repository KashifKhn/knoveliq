import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Chip, Notice, Page } from '@/components/atelier';
import { Icon } from '@/components/shell';
import { clampGeneration, DEFAULT_GENERATION, loadGenerationSettings, saveGenerationSettings, type GenerationSettings } from '@/features/generation/settings';
import { useWorkspace } from '@/features/workspace/state';
import { catalogEntry } from '@/models/catalog';
import { useTheme } from '@/theme';

const TEMPERATURE = [
  { value: '0.2', label: 'Precise' },
  { value: '0.7', label: 'Balanced' },
  { value: '1.1', label: 'Creative' },
] as const;

const TOP_P = [
  { value: '0.5', label: 'Focused' },
  { value: '0.9', label: 'Balanced' },
  { value: '1', label: 'Full' },
] as const;

const MAX_TOKENS = [256, 512, 1024, 2048] as const;

export default function GenerationSettingsScreen() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const { state } = useWorkspace();
  const [settings, setSettings] = useState<GenerationSettings>({ ...DEFAULT_GENERATION });
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    void loadGenerationSettings().then((loaded) => { if (active) setSettings(loaded); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, []));

  function update(patch: Partial<GenerationSettings>) {
    const next = clampGeneration({ ...settings, ...patch });
    setSettings(next);
    setSaved(false);
    setError(false);
    void saveGenerationSettings(next).then(() => setSaved(true)).catch(() => setError(true));
  }

  const modelName = state.status === 'ready' && state.generationModel ? catalogEntry(state.generationModel)?.name : undefined;
  const modeLabel = state.status === 'ready' && state.mode !== 'sealed' ? 'Open' : 'Sealed';

  return <Page contentStyle={styles.page}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to Models" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>Generation Settings</Text>
      <Pressable accessibilityRole="button" onPress={() => update({ ...DEFAULT_GENERATION })} hitSlop={8}>
        <Text style={[styles.reset, { color: colors.accent }]}>Reset defaults</Text>
      </Pressable>
    </View>

    <View style={[styles.contextPill, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Text style={[styles.contextLabel, { color: colors.textVariant }]}>Applying to</Text>
      <Text style={[styles.mono, { color: colors.accent }]} numberOfLines={1}>{modelName ?? 'No model installed'} · {modeLabel}</Text>
    </View>

    {error && <Notice error message="Could not save generation settings." />}

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Temperature</Text>
        <Text style={[styles.mono, { color: colors.accent }]}>{settings.temperature.toFixed(2)}</Text>
      </View>
      <SegmentedRow options={TEMPERATURE} value={String(settings.temperature)} onChange={(value) => update({ temperature: Number(value) })} />
      <Text style={[styles.body, { color: colors.textVariant }]}>Lower values keep answers closely grounded in your cited documents.</Text>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Top-p</Text>
        <Text style={[styles.mono, { color: colors.accent }]}>{settings.topP.toFixed(2)}</Text>
      </View>
      <SegmentedRow options={TOP_P} value={String(settings.topP)} onChange={(value) => update({ topP: Number(value) })} />
      <Text style={[styles.body, { color: colors.textVariant }]}>Limits sampling to the most likely tokens. Lower values are safer for factual work.</Text>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Max output tokens</Text>
        <Text style={[styles.mono, { color: colors.accent }]}>{settings.maxTokens.toLocaleString()}</Text>
      </View>
      <View style={styles.chipRow}>
        {MAX_TOKENS.map((tokens) => <Chip key={tokens} label={tokens.toLocaleString()} selected={settings.maxTokens === tokens} onPress={() => update({ maxTokens: tokens })} />)}
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>Upper bound on generated tokens per reply. Longer answers take more time and memory.</Text>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>When this applies</Text>
        {saved && <Text style={[styles.mono, { color: colors.accent }]}>Saved</Text>}
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>These settings affect local generation and the max-token limit sent to an approved provider. Remote providers may apply their own limits. They never change retention or what is sent.</Text>
    </View>

    <Button quiet label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />
  </Page>;
}

function SegmentedRow({ options, value, onChange }: {
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors } = useTheme();
  return <View style={[styles.segmented, { borderColor: colors.outline, backgroundColor: colors.container }]}>
    {options.map((option) => {
      const selected = option.value === value;
      return <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(option.value)}
        style={[styles.segment, selected && { backgroundColor: colors.containerLow, borderColor: colors.outline }]}>
        <Text style={[styles.segmentLabel, { color: selected ? colors.accent : colors.textVariant }]}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerIcon: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  reset: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  contextPill: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 12 },
  contextLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: 16, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 8 },
  segmentLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
