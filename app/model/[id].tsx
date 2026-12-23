import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import { catalogEntry } from '@/models/catalog';
import { useTheme } from '@/theme';

const GB = 1024 * 1024 * 1024;
const MB = 1024 * 1024;

const PURPOSE: Record<string, string> = { generation: 'Chat', embedding: 'Search', speech: 'Speech' };

export default function ModelDetails() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const entry = catalogEntry(id);
  const { models, download, pause, cancel, remove, chooseDefault, activeGeneration } = useModels();
  const view = models.find((row) => row.entry.id === id);
  const installed = view?.installed ?? false;
  const phase = view?.phase ?? { status: 'idle' as const };
  const isDefault = installed && activeGeneration === id;
  const paused = phase.status === 'paused';
  const downloading = phase.status === 'downloading' || phase.status === 'verifying';
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  if (!entry) return <Page>
    <DetailHeader title="Model Details" onBack={() => router.canGoBack() ? router.back() : router.replace('/models')} />
    <Notice message="This model is not in the catalog." />
    <Button label="Back to Models" onPress={() => router.replace('/models')} />
  </Page>;

  const tag = isDefault ? 'Default' : installed ? 'Installed' : entry.minRamGB >= 8 ? 'Too large' : entry.minRamGB >= 6 ? 'May be slow' : 'Available';
  const tone = isDefault || installed ? 'sealed' : entry.minRamGB >= 8 ? 'error' : entry.minRamGB >= 6 ? 'warning' : 'sealed';
  const sizeGB = (entry.size / GB).toFixed(2);
  const specs = [
    { label: 'Quantization', value: entry.quantization },
    { label: 'Download', value: `${sizeGB} GB` },
    { label: 'Context', value: entry.purpose === 'speech' ? 'Audio model' : `${entry.context.toLocaleString()} tokens` },
    { label: 'License', value: entry.license },
    { label: 'Needs RAM', value: `${entry.minRamGB} GB` },
    { label: 'Purpose', value: PURPOSE[entry.purpose] ?? entry.purpose },
  ];
  const memoryRatio = Math.min(1, entry.minRamGB / 8);

  return <Page contentStyle={styles.page}
    overlay={<View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      {phase.status === 'downloading' || paused
        ? <View style={styles.footerRow}>
          <View style={styles.footerCell}><Button label={paused ? 'Resume download' : 'Pause download'} onPress={() => void (paused ? download(entry) : pause(entry))} /></View>
          <View style={styles.footerCell}><Button quiet label="Cancel download" onPress={() => void cancel(entry)} /></View>
        </View>
        : downloading
          ? <Button quiet label="Cancel download" onPress={() => void cancel(entry)} />
          : installed
            ? <View style={styles.footerRow}>
              {entry.purpose === 'generation' && !isDefault && <View style={styles.footerCell}><Button label="Use for chat" onPress={() => void chooseDefault(entry)} /></View>}
              <View style={styles.footerCell}><Button quiet danger label="Delete model" onPress={() => setConfirmingDelete(true)} /></View>
            </View>
            : <Button label={`Download (${sizeGB} GB)`} onPress={() => void download(entry)} />}
    </View>}>
    <DetailHeader title="Model Details" onBack={() => router.canGoBack() ? router.back() : router.replace('/models')}
      right={<Tag label="Offline" />} />

    <View style={styles.hero}>
      <View style={styles.heroTop}>
        <View style={styles.heroName}>
          <Text accessibilityRole="header" style={[styles.name, { color: dark ? colors.text : colors.brandDepth }]}>{entry.name}</Text>
        </View>
        <Tag label={tag} tone={tone} />
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>{entry.description}</Text>
    </View>

    {phase.status === 'downloading' && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Progress value={phase.received} total={phase.total > 0 ? phase.total : entry.size} />
      <Text style={[styles.mono, { color: colors.textVariant }]}>
        {Math.round(phase.received / MB)} / {Math.round((phase.total > 0 ? phase.total : entry.size) / MB)} MB · verified after download
      </Text>
    </View>}
    {paused && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Progress value={phase.received} total={entry.size} />
      <Text style={[styles.mono, { color: colors.textVariant }]}>
        Paused at {Math.round(phase.received / MB)} / {Math.round(entry.size / MB)} MB · resume to continue
      </Text>
    </View>}
    {phase.status === 'verifying' && <Notice message="Verifying the download against its SHA-256…" />}

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>Specifications</Text>
      <View style={styles.specs}>
        {specs.map((spec) => <View key={spec.label} style={[styles.spec, { backgroundColor: colors.container }]}>
          <Text style={[styles.specLabel, { color: colors.textVariant }]}>{spec.label}</Text>
          <Text style={[styles.mono, { color: colors.text }]} numberOfLines={1}>{spec.value}</Text>
        </View>)}
      </View>
      <Text style={[styles.mono, { color: colors.textMuted }]} numberOfLines={1}>SHA-256 {entry.sha256.slice(0, 12)}…{entry.sha256.slice(-4)}</Text>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.perfTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Expected performance</Text>
        <Text style={[styles.mono, { color: colors.accent }]}>{entry.minRamGB} GB RAM</Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.containerHigh }]}>
        <View style={[styles.fill, { width: `${Math.max(4, Math.round(memoryRatio * 100))}%`, backgroundColor: colors.gold }]} />
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Needs about {entry.minRamGB} GB of device memory. Run the device benchmark for measured speed on this phone.
      </Text>
      <Button quiet label="Run device benchmark" onPress={() => router.push('/benchmark')} />
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>Source</Text>
      <Text style={[styles.mono, { color: colors.textVariant }]} selectable>{entry.url}</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>The download is checked against the SHA-256 above before install. No network request is made in Sealed mode until you start a download.</Text>
    </View>

    <ConfirmDialog visible={confirmingDelete}
      title="Delete model?"
      message={`Removes ${entry.name} and its embeddings from this device.`}
      onCancel={() => setConfirmingDelete(false)}
      onConfirm={() => { setConfirmingDelete(false); void remove(entry); }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 120, gap: 16 },
  hero: { gap: 6 },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  heroName: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  name: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5, flexShrink: 1 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  specs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  spec: { flexGrow: 1, flexBasis: '45%', borderRadius: 12, padding: 12, gap: 4 },
  specLabel: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  perfTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
  footerRow: { flexDirection: 'row', gap: 12 },
  footerCell: { flex: 1 },
});
