import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Paths } from 'expo-file-system';
import { Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import { useTheme } from '@/theme';
import { useTapGuard } from '@/components/use-tap-guard';

const GB = 1024 * 1024 * 1024;
const MB = 1024 * 1024;

export default function Downloads() {
  const router = useRouter();
  const { colors } = useTheme();
  const guard = useTapGuard();
  const { models, error, download, pause, cancel } = useModels();
  const [free, setFree] = useState<number | null>(null);

  useEffect(() => {
    try { setFree(Paths.availableDiskSpace); } catch { setFree(null); }
  }, []);

  const active = models.filter((row) => row.phase.status === 'downloading' || row.phase.status === 'verifying' || row.phase.status === 'paused');
  const verified = models.filter((row) => row.installed);
  const available = models.filter((row) => !row.installed && row.phase.status === 'idle');

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Downloads" onBack={() => router.canGoBack() ? router.back() : router.replace('/models')}
      right={free !== null ? <Text style={[styles.mono, { color: colors.textVariant }]}>{(free / GB).toFixed(1)} GB free</Text> : undefined} />

    {error && <Notice error message={error} />}

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Active</Text>
      {active.length === 0
        ? <Text style={[styles.body, { color: colors.textVariant }]}>No active or paused downloads. A download keeps running when you move to another screen; leaving the app pauses it so you can resume later.</Text>
        : active.map(({ entry, phase }) => <View key={entry.id} style={[styles.card, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
          <View style={styles.cardTop}>
            <View style={styles.cardInfo}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{entry.name}</Text>
              <Text style={[styles.mono, { color: colors.accent }]}>
                {phase.status === 'downloading'
                  ? `${(phase.received / GB).toFixed(2)} / ${((phase.total > 0 ? phase.total : entry.size) / GB).toFixed(2)} GB · ${Math.round(phase.received / MB)} MB`
                  : phase.status === 'paused'
                    ? `Paused at ${(phase.received / GB).toFixed(2)} / ${(entry.size / GB).toFixed(2)} GB`
                    : 'Verifying checksum…'}
              </Text>
            </View>
            <Text style={[styles.mono, { color: colors.sealed }]}>
              {phase.status === 'downloading'
                ? `${Math.round((phase.received / Math.max(1, phase.total > 0 ? phase.total : entry.size)) * 100)}%`
                : phase.status === 'paused' ? 'Paused' : 'SHA'}
            </Text>
          </View>
          {(phase.status === 'downloading' || phase.status === 'paused') && <Progress value={phase.received} total={phase.status === 'downloading' && phase.total > 0 ? phase.total : entry.size} />}
          <View style={styles.actions}>
            {phase.status === 'downloading' && <Pressable accessibilityRole="button" onPress={() => void pause(entry)} style={[styles.outlineButton, { borderColor: colors.outline }]}>
              <Text style={[styles.outlineLabel, { color: colors.text }]}>Pause</Text>
            </Pressable>}
            {phase.status === 'paused' && <Pressable accessibilityRole="button" onPress={() => void download(entry)} style={[styles.outlineButton, { borderColor: colors.outline }]}>
              <Text style={[styles.outlineLabel, { color: colors.accent }]}>Resume</Text>
            </Pressable>}
            {phase.status !== 'verifying' && <Pressable accessibilityRole="button" onPress={() => void cancel(entry)} style={[styles.outlineButton, { borderColor: colors.outline }]}>
              <Text style={[styles.outlineLabel, { color: colors.error }]}>Cancel</Text>
            </Pressable>}
          </View>
        </View>)}
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Verified</Text>
      {verified.length === 0
        ? <Text style={[styles.body, { color: colors.textVariant }]}>No models installed yet.</Text>
        : verified.map(({ entry }) => <Pressable key={entry.id} accessibilityRole="button" onPress={() => guard(() => router.push({ pathname: '/model/[id]', params: { id: entry.id } }))}
          style={({ pressed }) => [styles.row, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
          <View style={styles.cardInfo}>
            <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{entry.name}</Text>
            <Text style={[styles.mono, { color: colors.textVariant }]}>{(entry.size / GB).toFixed(2)} GB · SHA-256 verified</Text>
          </View>
          <Tag label="Ready" />
        </Pressable>)}
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Available</Text>
      {available.map(({ entry }) => <View key={entry.id} style={[styles.row, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.cardInfo}>
          <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>{entry.name}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>{(entry.size / GB).toFixed(2)} GB · {entry.quantization}</Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => void download(entry)} style={[styles.outlineButton, { borderColor: colors.outline }]}>
          <Icon name="download" size={16} color={colors.accent} />
          <Text style={[styles.outlineLabel, { color: colors.accent }]}>Download</Text>
        </Pressable>
      </View>)}
    </View>

    <Pressable accessibilityRole="button" onPress={() => router.push('/models-discover')} style={[styles.browse, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.browseLabel, { color: colors.accent }]}>Browse model catalog</Text>
      <Icon name="chevron-right" size={18} color={colors.textVariant} />
    </Pressable>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 24 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cardInfo: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  actions: { flexDirection: 'row', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  outlineButton: { minHeight: 48, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  outlineLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  browse: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 20, padding: 16 },
  browseLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
});
