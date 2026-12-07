import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Button, Card, Chip, Copy, Notice, Page, ScreenHeader, Segmented } from '@/components/atelier';
import { clampGeneration, DEFAULT_GENERATION, loadGenerationSettings, saveGenerationSettings, type GenerationSettings } from '@/features/generation/settings';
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
  const { colors } = useTheme();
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

  return <Page>
    <ScreenHeader title="Generation" subtitle="Sampling settings used for on-device answers." onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    {error && <Notice error message="Could not save generation settings." />}

    <Card>
      <Copy variant="heading">Temperature</Copy>
      <Copy muted>Lower values keep answers focused and repeatable; higher values allow more variety.</Copy>
      <Segmented options={TEMPERATURE} value={String(settings.temperature)} onChange={(value) => update({ temperature: Number(value) })} />
      <Copy variant="monoSm" muted>Current: {settings.temperature.toFixed(1)}</Copy>
    </Card>

    <Card>
      <Copy variant="heading">Top-p</Copy>
      <Copy muted>Limits sampling to the most likely tokens. Lower values are safer for factual work.</Copy>
      <Segmented options={TOP_P} value={String(settings.topP)} onChange={(value) => update({ topP: Number(value) })} />
      <Copy variant="monoSm" muted>Current: {settings.topP.toFixed(1)}</Copy>
    </Card>

    <Card>
      <Copy variant="heading">Maximum answer length</Copy>
      <Copy muted>Upper bound on generated tokens per reply. Longer answers take more time and memory.</Copy>
      <View style={styles.row}>
        {MAX_TOKENS.map((tokens) => <Chip key={tokens} label={`${tokens}`} selected={settings.maxTokens === tokens} onPress={() => update({ maxTokens: tokens })} />)}
      </View>
      <Copy variant="monoSm" muted>Current: {settings.maxTokens} tokens</Copy>
    </Card>

    <Card>
      <Copy variant="heading">When this applies</Copy>
      <Copy muted>These settings affect local generation and the max-token limit sent to an approved provider. Remote providers may apply their own limits. They never change retention or what is sent.</Copy>
      {saved && <Copy variant="monoSm" style={{ color: colors.accent }}>Saved on this device.</Copy>}
    </Card>

    <Button quiet label="Reset to defaults" onPress={() => update({ ...DEFAULT_GENERATION })} />
  </Page>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
