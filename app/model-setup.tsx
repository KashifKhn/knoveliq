import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Paths } from 'expo-file-system';
import { Button, Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import { useTheme } from '@/theme';

const GB = 1024 * 1024 * 1024;
const MB = 1024 * 1024;

export default function ModelSetup() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const { models, error, download, pause, cancel, chooseDefault, activeGeneration } = useModels();
  const [free, setFree] = useState<number | null>(null);

  useEffect(() => {
    try { setFree(Paths.availableDiskSpace); } catch { setFree(null); }
  }, []);

  const generation = models.filter((row) => row.entry.purpose === 'generation');
  const installed = models.filter((row) => row.installed);
  const recommended = generation.find((row) => !row.installed) ?? generation.find((row) => row.entry.id === activeGeneration) ?? generation[0];
  const alternatives = generation.filter((row) => row.entry.id !== recommended?.entry.id);

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Model setup" onBack={() => router.canGoBack() ? router.back() : router.replace('/models')} right={<Tag label="On-device" />} />

    <View style={styles.headerCopy}>
      <Text style={[styles.eyebrow, { color: colors.accent }]}>STEP · DEVICE CHECK</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>Choose your offline model</Text>
    </View>

    <View style={[styles.deviceCard, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <DeviceStat label="Free storage" value={free !== null ? `${(free / GB).toFixed(1)} GB` : '—'} />
      <DeviceStat label="Installed" value={`${installed.length}`} />
      <DeviceStat label="Default chat" value={activeGeneration ? 'Yes' : 'None'} />
    </View>

    {error && <Notice error message={error} />}
    {!recommended && <Notice message="No generation models are available in the catalog." />}

    {recommended && (() => {
      const { entry, installed: isInstalled, phase } = recommended;
      const paused = phase.status === 'paused';
      const downloading = phase.status === 'downloading' || phase.status === 'verifying';
      const isDefault = activeGeneration === entry.id;
      return <View style={[styles.recommended, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
        <View style={styles.recommendedTop}>
          <View style={styles.recommendedInfo}>
            <Tag label={isDefault ? 'Current model' : entry.minRamGB <= 4 ? 'Best for your phone' : 'Recommended'} />
            <Text style={[styles.recommendedName, { color: dark ? colors.text : colors.brandDepth }]}>{entry.name}</Text>
          </View>
          <Text style={[styles.mono, { color: colors.textVariant }]}>{(entry.size / GB).toFixed(2)} GB</Text>
        </View>
        <Text style={[styles.body, { color: colors.textVariant }]}>{entry.description}</Text>
        {phase.status === 'downloading' && <>
          <Progress value={phase.received} total={phase.total > 0 ? phase.total : entry.size} />
          <Text style={[styles.mono, { color: colors.accent }]}>
            {(phase.received / GB).toFixed(2)} / {((phase.total > 0 ? phase.total : entry.size) / GB).toFixed(2)} GB
          </Text>
        </>}
        {paused && <>
          <Progress value={phase.received} total={entry.size} />
          <Text style={[styles.mono, { color: colors.accent }]}>
            Paused at {(phase.received / GB).toFixed(2)} / {(entry.size / GB).toFixed(2)} GB
          </Text>
        </>}
        {isInstalled
          ? <View style={styles.inline}>
            <Icon name="check-circle-outline" size={18} color={colors.sealed} />
            <Text style={[styles.body, { color: colors.sealed, flex: 1 }]}>{isDefault ? 'Ready and set for chat.' : 'Installed. Use it for chat.'}</Text>
            {!isDefault && <Button quiet label="Use for chat" onPress={() => void chooseDefault(entry)} />}
          </View>
          : phase.status === 'downloading' || paused
            ? <View style={styles.inline}>
              <Button label={paused ? 'Resume download' : 'Pause download'} quiet={false}
                onPress={() => void (paused ? download(entry) : pause(entry))} />
              <Button quiet label="Cancel" onPress={() => void cancel(entry)} />
            </View>
            : downloading
              ? <Button label="Cancel download" onPress={() => void cancel(entry)} />
              : <Button label={`Download (${(entry.size / GB).toFixed(1)} GB)`} onPress={() => void download(entry)} />}
      </View>;
    })()}

    {alternatives.length > 0 && <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Alternatives</Text>
      {alternatives.map(({ entry, installed: isInstalled }) => <Pressable key={entry.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/model/[id]', params: { id: entry.id } })}
        style={({ pressed }) => [styles.altRow, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
        <View style={styles.altInfo}>
          <Text style={[styles.altTitle, { color: colors.text }]} numberOfLines={1}>{entry.name}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={1}>
            {(entry.size / GB).toFixed(2)} GB · {entry.minRamGB} GB RAM · {entry.quantization}
          </Text>
        </View>
        <Tag label={isInstalled ? 'Ready' : entry.minRamGB >= 6 ? 'May be slow' : 'Fits RAM'} tone={!isInstalled && entry.minRamGB >= 6 ? 'warning' : 'sealed'} />
      </Pressable>)}
      <Pressable accessibilityRole="button" onPress={() => router.push('/models-discover')} style={styles.browse}>
        <Text style={[styles.body, { color: colors.accent }]}>Browse all models</Text>
        <Icon name="chevron-right" size={18} color={colors.textVariant} />
      </Pressable>
    </View>}

    <Button quiet label="Skip for now and use online AI" onPress={() => router.push('/settings?mode=1')} />
  </Page>;
}

function DeviceStat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return <View style={styles.stat}>
    <Text style={[styles.statLabel, { color: colors.textVariant }]}>{label}</Text>
    <Text style={[styles.mono, { color: colors.text }]}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  headerCopy: { gap: 6 },
  eyebrow: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  deviceCard: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  stat: { flex: 1, gap: 2 },
  statLabel: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  recommended: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  recommendedTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  recommendedInfo: { flex: 1, minWidth: 0, gap: 6 },
  recommendedName: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  altRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  altInfo: { flex: 1, minWidth: 0, gap: 2 },
  altTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  browse: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 4 },
});
