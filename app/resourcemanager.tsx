import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import { useTheme } from '@/theme';
import { useTapGuard } from '@/components/use-tap-guard';

const GB = 1024 * 1024 * 1024;

export default function ResourceManager() {
  const router = useRouter();
  const { colors } = useTheme();
  const guard = useTapGuard();
  const { models, error, activeGeneration } = useModels();
  const installed = models.filter((row) => row.installed);
  const recommendedRam = installed.reduce((sum, row) => sum + row.entry.minRamGB, 0);
  const storageGB = installed.reduce((sum, row) => sum + row.entry.size, 0) / GB;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Resource manager" onBack={() => router.canGoBack() ? router.back() : router.replace('/models')}
      right={<Tag label={`${installed.length} installed`} />} />

    {error && <Notice error message={error} />}

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.top}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Memory guidance</Text>
        <Text style={[styles.mono, { color: colors.accent }]}>{recommendedRam} GB recommended</Text>
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        This is the sum of catalog memory recommendations for installed models, not live RAM usage. The model runtime reports actual allocation during generation.
      </Text>
      <View style={styles.split}>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{installed.length} {installed.length === 1 ? 'model' : 'models'}</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{storageGB.toFixed(2)} GB on disk</Text>
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Installed models</Text>
      {installed.length === 0
        ? <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>No models installed</Text>
          <Text style={[styles.body, { color: colors.textVariant }]}>Add a model from Discover to enable on-device generation, search embeddings or speech.</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/models-discover')} style={styles.linkRow}>
            <Text style={[styles.link, { color: colors.accent }]}>Browse catalog</Text>
            <Icon name="chevron-right" size={18} color={colors.textVariant} />
          </Pressable>
        </View>
        : installed.map(({ entry }) => <Pressable key={entry.id} accessibilityRole="button" onPress={() => guard(() => router.push({ pathname: '/model/[id]', params: { id: entry.id } }))}
          style={({ pressed }) => [styles.row, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
          <View style={styles.rowMain}>
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, { color: colors.text }]} numberOfLines={2}>{entry.name}</Text>
              <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={2}>
                {entry.minRamGB} GB RAM · {(entry.size / GB).toFixed(2)} GB disk · {entry.purpose}
              </Text>
            </View>
            {activeGeneration === entry.id && <Tag label="Default" />}
          </View>
          <Icon name="chevron-right" size={20} color={colors.textVariant} />
        </Pressable>)}
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>Active jobs</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Per-task memory tracking and manual unload are not exposed in this build. Long-running indexing and downloads show progress on their own screens.
      </Text>
      <View style={styles.split}>
        <Pressable accessibilityRole="button" onPress={() => router.push('/downloads')} style={styles.linkRow}>
          <Text style={[styles.link, { color: colors.accent }]}>Downloads</Text>
          <Icon name="chevron-right" size={18} color={colors.textVariant} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/benchmark')} style={styles.linkRow}>
          <Text style={[styles.link, { color: colors.accent }]}>Benchmark</Text>
          <Icon name="chevron-right" size={18} color={colors.textVariant} />
        </Pressable>
      </View>
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  split: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  rowMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flex: 1, minWidth: 0 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  link: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
});
