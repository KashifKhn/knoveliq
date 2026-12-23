import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Paths } from 'expo-file-system';
import { Button, ConfirmDialog, Notice, Page, Progress } from '@/components/atelier';
import { Icon, IconButton, SectionRow, TabsPill, Tag, WorkspaceHeader } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import type { CatalogEntry } from '@/models/catalog';
import { useTheme } from '@/theme';
import { useTapGuard } from '@/components/use-tap-guard';

const GB = 1024 * 1024 * 1024;
const MB = 1024 * 1024;

const TABS = [
  { value: 'installed', label: 'Installed' },
  { value: 'available', label: 'Available' },
  { value: 'providers', label: 'Providers' },
] as const;

const PURPOSE_LABEL: Record<CatalogEntry['purpose'], string> = {
  generation: 'Chat',
  embedding: 'Search',
  speech: 'Speech',
};

export default function Models() {
  const router = useRouter();
  const { colors } = useTheme();
  const guard = useTapGuard();
  const { models, error, download, pause, cancel, remove, chooseDefault, activeGeneration } = useModels();
  const [tab, setTab] = useState<string>('installed');
  const [deleteTarget, setDeleteTarget] = useState<CatalogEntry | null>(null);
  const [disk, setDisk] = useState<{ used: number; total: number } | null>(null);

  useEffect(() => {
    try {
      const total = Paths.totalDiskSpace;
      setDisk({ used: Math.max(0, total - Paths.availableDiskSpace), total });
    } catch {
      setDisk(null);
    }
  }, []);

  const installedModels = models.filter((view) => view.installed);
  const shown = tab === 'available' ? models.filter((view) => !view.installed)
    : tab === 'installed' ? installedModels
      : [];
  const modelBytes = installedModels.reduce((sum, view) => sum + view.entry.size, 0);
  const modelGB = (modelBytes / GB).toFixed(1);
  const totalGB = disk ? Math.round(disk.total / GB) : 0;
  const ratio = disk && disk.total > 0 ? Math.min(1, modelBytes / disk.total) : 0;

  function confirmRemove(entry: CatalogEntry) {
    setDeleteTarget(entry);
  }

  return <Page tabs contentStyle={styles.content}>
    <WorkspaceHeader title="Models" right={<IconButton name="download" label="Downloads" onPress={() => router.push('/downloads')} />} />

    <View style={[styles.summary, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <View style={styles.summaryRow}>
        <Text style={[styles.summaryLabel, { color: colors.text }]}>On-device model storage</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{modelGB} / {totalGB || 12} GB</Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.containerLow }]}>
        <View style={[styles.fill, { backgroundColor: colors.gold, width: `${Math.max(4, Math.round(ratio * 100))}%` }]} />
      </View>
    </View>

    <TabsPill options={TABS} value={tab} onChange={setTab} />
    {error && <Notice error message={error} />}

    {tab === 'providers' ? <View style={styles.section}>
      <SectionRow title="Remote providers" />
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Cloud and home servers</Text>
        <Text style={[styles.cardMeta, { color: colors.textVariant }]}>Configure an OpenAI-compatible or Anthropic provider for Open or Home network mode. Sealed mode never contacts one.</Text>
        <Pressable accessibilityRole="button" onPress={() => router.push('/providers')} style={[styles.outlineButton, { borderColor: colors.outline }]}>
          <Text style={[styles.outlineLabel, { color: colors.text }]}>Manage providers</Text>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" onPress={() => router.push('/model-setup')} style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Model setup</Text>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/models-discover')} style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Browse model catalog</Text>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/downloads')} style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Downloads</Text>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/resourcemanager')} style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Resource manager</Text>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/generation')} style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Answer settings</Text>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/compare')} style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Compare two models</Text>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push('/benchmark')} style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Device benchmark</Text>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>
    </View> : <View style={styles.section}>
      {tab === 'available' && <>
        <Notice message="Model downloads are an explicit network action. Providers are also available in Open or Home mode with exact-request approval." />
        <Button quiet label="Browse full catalog" onPress={() => router.push('/models-discover')} />
      </>}
      {shown.length === 0 && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>No installed models</Text>
        <Text style={[styles.cardMeta, { color: colors.textVariant }]}>Keyword search works without a model. Add one from Available to enable on-device answers.</Text>
        <Pressable accessibilityRole="button" onPress={() => setTab('available')} style={[styles.outlineButton, { borderColor: colors.outline }]}>
          <Text style={[styles.outlineLabel, { color: colors.text }]}>Browse available</Text>
        </Pressable>
      </View>}
      {shown.map(({ entry, installed, phase }) => {
        const isDefault = installed && activeGeneration === entry.id;
        const paused = phase.status === 'paused';
        const downloading = phase.status === 'downloading' || phase.status === 'verifying';
        const busy = downloading || paused;
        const tag = isDefault ? 'Default' : installed ? 'Installed' : entry.minRamGB >= 8 ? 'Too large' : entry.minRamGB >= 6 ? 'May be slow' : 'Available';
        const tone = isDefault || installed ? 'sealed' : entry.minRamGB >= 8 ? 'error' : entry.minRamGB >= 6 ? 'warning' : 'sealed';
        return <View key={entry.id} style={[styles.card, { borderColor: isDefault ? colors.gold : colors.outline, backgroundColor: colors.containerLow }]}>
          <View style={styles.cardTop}>
            <View style={styles.cardInfo}>
              <Text style={[styles.cardTitle, { color: colors.text }]}>{entry.name}</Text>
              <Text style={[styles.mono, { color: colors.textVariant }]}>
                {(entry.size / GB).toFixed(1)} GB · {entry.minRamGB} GB RAM · {PURPOSE_LABEL[entry.purpose]}
              </Text>
            </View>
            <Tag label={tag} tone={tone} />
          </View>

          {phase.status === 'downloading' && <>
            <Progress value={phase.received} total={phase.total > 0 ? phase.total : entry.size} />
            <Text style={[styles.mono, { color: colors.textVariant }]}>
              Downloading… {Math.round(phase.received / MB)} / {Math.round((phase.total > 0 ? phase.total : entry.size) / MB)} MB
            </Text>
          </>}
          {paused && <>
            <Progress value={phase.received} total={entry.size} />
            <Text style={[styles.mono, { color: colors.textVariant }]}>
              Paused at {Math.round(phase.received / MB)} / {Math.round(entry.size / MB)} MB
            </Text>
          </>}
          {phase.status === 'verifying' && <Text style={[styles.mono, { color: colors.textVariant }]}>Verifying checksum…</Text>}

          <View style={[styles.cardFooter, { borderTopColor: colors.outline }]}>
            <Text style={[styles.statusText, { color: installed ? colors.sealed : colors.textVariant }]}>
              {isDefault ? 'Great for your phone' : installed ? 'Ready on device' : paused ? 'Paused — resume when ready' : busy ? 'Working…' : 'Download to use on this device'}
            </Text>
            <View style={styles.actions}>
              {!installed && !busy && <GoldButton label="Download" onPress={() => void download(entry)} />}
              {paused && <GoldButton label="Resume" onPress={() => void download(entry)} />}
              {phase.status === 'downloading' && <OutlineButton label="Pause" onPress={() => void pause(entry)} />}
              {(phase.status === 'downloading' || paused) && <OutlineButton label="Cancel" onPress={() => void cancel(entry)} />}
              {installed && entry.purpose === 'generation' && !isDefault && <GoldButton label="Use for chat" onPress={() => void chooseDefault(entry)} />}
              {installed && <OutlineButton label="Delete" tone="error" onPress={() => confirmRemove(entry)} />}
              <Pressable accessibilityRole="button" accessibilityLabel={`Details for ${entry.name}`} onPress={() => guard(() => router.push({ pathname: '/model/[id]', params: { id: entry.id } }))} hitSlop={8} style={styles.detailsButton}>
                <Icon name="information-outline" size={18} color={colors.textVariant} />
              </Pressable>
            </View>
          </View>
        </View>;
      })}
    </View>}

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete model?"
      message={deleteTarget ? `Removes ${deleteTarget.name} and its embeddings from this device.` : ''}
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void remove(deleteTarget);
        setDeleteTarget(null);
      }} />
  </Page>;
}

function GoldButton({ label, onPress }: { label: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={styles.goldButton}>
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="modelGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#E8C987" />
          <Stop offset="1" stopColor="#C79A3B" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" rx={16} fill="url(#modelGold)" />
    </Svg>
    <Text style={styles.goldLabel}>{label}</Text>
  </Pressable>;
}

function OutlineButton({ label, onPress, tone }: { label: string; onPress: () => void; tone?: 'error' }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress} style={[styles.outlineButton, { borderColor: colors.outline }]}>
    <Text style={[styles.outlineLabel, { color: tone === 'error' ? colors.error : colors.text }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  content: { paddingTop: 24, paddingBottom: 120, gap: 16 },
  summary: { borderWidth: 1, borderRadius: 20, padding: 12, gap: 8 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  summaryLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, flexShrink: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  section: { gap: 12 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  cardInfo: { flex: 1, gap: 4 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  cardMeta: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  cardFooter: { flexDirection: 'column', alignItems: 'stretch', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  statusText: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, width: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  detailsButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  goldButton: { flexGrow: 1, minHeight: 48, paddingHorizontal: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  goldLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, color: '#1A1206' },
  outlineButton: { flexGrow: 1, minHeight: 48, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  outlineLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  linkCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
