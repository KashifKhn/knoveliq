import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { OnboardingShell } from '@/components/onboarding';
import { Icon, Tag } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import { useTheme } from '@/theme';

const GB = 1024 * 1024 * 1024;

export default function OnboardingDownload() {
  const router = useRouter();
  const { colors } = useTheme();
  const { models, activeGeneration } = useModels();
  const installed = models.find((row) => row.installed && row.entry.id === activeGeneration);
  const recommended = models.find((row) => row.entry.purpose === 'generation' && !row.installed);
  const next = () => router.push('/onboarding-import');

  return <OnboardingShell step={7} total={9} badge="Optional · On-device" title="On-device models"
    body="Models make answers generative. Keyword search and your library work even with no model installed."
    onBack={() => router.back()} onSkip={next} onNext={next}>
    <View style={[styles.card, { borderColor: installed ? colors.gold : colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>{installed ? installed.entry.name : 'No chat model installed'}</Text>
        <Tag label={installed ? 'Ready' : 'Optional'} />
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        {installed
          ? `Active model · ${(installed.entry.size / GB).toFixed(2)} GB on disk.`
          : recommended
            ? `You can download ${recommended.entry.name} (${(recommended.entry.size / GB).toFixed(2)} GB) from Models after entering.`
            : 'Install a generation model from Models after entering to enable on-device answers.'}
      </Text>
      <View style={[styles.footerRow, { borderTopColor: colors.outline }]}>
        <Icon name="shield-check-outline" size={16} color={colors.sealed} />
        <Text style={[styles.mono, { color: colors.textVariant }]}>Downloads are SHA-256 verified before install</Text>
      </View>
    </View>
    <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Model downloads can be large. Use Wi-Fi and keep the Downloads screen open while a model transfers.
      </Text>
    </View>
  </OnboardingShell>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24, flex: 1 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, flexShrink: 1 },
  note: { borderWidth: 1, borderRadius: 20, padding: 16 },
});
