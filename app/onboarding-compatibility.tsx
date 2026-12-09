import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Paths } from 'expo-file-system';
import { OnboardingShell } from '@/components/onboarding';
import { Icon } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import { useTheme } from '@/theme';

const GB = 1024 * 1024 * 1024;

export default function OnboardingCompatibility() {
  const router = useRouter();
  const { colors } = useTheme();
  const { models, activeGeneration } = useModels();
  const [free, setFree] = useState<number | null>(null);

  useEffect(() => {
    try { setFree(Paths.availableDiskSpace); } catch { setFree(null); }
  }, []);

  const installed = models.filter((row) => row.installed);
  const active = models.find((row) => row.entry.id === activeGeneration);
  const next = () => router.push('/onboarding-provider');
  const ready = free === null || free > 2 * GB;

  return <OnboardingShell step={5} total={9} badge={ready ? 'Storage checked' : 'Low storage'} title="Device check"
    body="Knoveliq checks free storage and your installed models. It does not claim a performance tier without measuring this device."
    onBack={() => router.back()} onSkip={next} onNext={next}>
    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Row icon="harddisk" label="Free storage" value={free !== null ? `${(free / GB).toFixed(1)} GB` : '—'} />
      <Row icon="cube-outline" label="Installed models" value={`${installed.length}`} />
      <Row icon="memory" label="Default chat model" value={active ? active.entry.name : 'None yet'} last />
    </View>
    <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Model cards show recommended memory. Run the in-app device benchmark after setup for measured speed and load time on this phone.
      </Text>
    </View>
  </OnboardingShell>;
}

function Row({ icon, label, value, last }: { icon: 'harddisk' | 'cube-outline' | 'memory'; label: string; value: string; last?: boolean }) {
  const { colors } = useTheme();
  return <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.outline }]}>
    <Icon name={icon} size={20} color={colors.accent} />
    <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
    <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={1}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingVertical: 10 },
  label: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, flex: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, flexShrink: 1, maxWidth: '55%' },
  note: { borderWidth: 1, borderRadius: 20, padding: 16 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
});
