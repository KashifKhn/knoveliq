import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Paths } from 'expo-file-system';
import { Button, Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader } from '@/components/shell';
import { workspace } from '@/database/workspace';
import { modelsDiskBytes } from '@/models/downloader';
import { useEmbeddingRebuild } from '@/features/models/useEmbeddingRebuild';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

const GB = 1024 * 1024 * 1024;

type Usage = {
  documents: number;
  chunks: number;
  chats: number;
  messages: number;
  collections: number;
  installed: number;
  modelBytes: number;
  used: number;
  total: number;
};

const EMPTY: Usage = { documents: 0, chunks: 0, chats: 0, messages: 0, collections: 0, installed: 0, modelBytes: 0, used: 0, total: 0 };

export default function Storage() {
  const router = useRouter();
  const { colors } = useTheme();
  const [usage, setUsage] = useState<Usage>(EMPTY);
  const [error, setError] = useState(false);
  const { state: rebuild, embeddingModel, start: startRebuild, cancel: cancelRebuild } = useEmbeddingRebuild();

  const refresh = useCallback(() => {
    void Promise.all([
      workspace.stats.storage().catch(() => null),
      workspace.collections.list().catch(() => []),
      workspace.models.list().catch(() => []),
      modelsDiskBytes().catch(() => 0),
    ]).then(([storage, collections, models, modelBytes]) => {
      const counts = storage ?? { documents: 0, chunks: 0, chats: 0, messages: 0 };
      let used = 0;
      let total = 0;
      try {
        total = Paths.totalDiskSpace;
        used = Math.max(0, total - Paths.availableDiskSpace);
      } catch {
        used = 0;
        total = 0;
      }
      setUsage({
        documents: counts.documents,
        chunks: counts.chunks,
        chats: counts.chats,
        messages: counts.messages,
        collections: collections.length,
        installed: models.length,
        modelBytes,
        used,
        total,
      });
      setError(false);
    }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  const usedGB = (usage.used / GB).toFixed(1);
  const totalGB = Math.max(1, Math.round(usage.total / GB));
  const modelGB = (usage.modelBytes / GB).toFixed(2);
  const modelRatio = usage.used > 0 ? Math.min(1, usage.modelBytes / usage.used) : 0;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Storage" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
      right={<Text style={[styles.mono, { color: colors.accent }]}>{usedGB} / {totalGB} GB</Text>} />

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.totalTop}>
        <Text style={[styles.big, { color: colors.text }]}>{usedGB} GB</Text>
        <Text style={[styles.caption, { color: colors.textVariant }]}>used on device</Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.containerHigh }]}>
        <View style={[styles.fillModel, { width: `${Math.max(2, Math.round(modelRatio * 100))}%`, backgroundColor: colors.gold }]} />
      </View>
      <Text style={[styles.caption, { color: colors.textVariant }]}>All files, embeddings and models are encrypted locally. Device usage includes other apps.</Text>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Breakdown</Text>
      <Category color={colors.gold} label="Offline AI models"
        detail={`${formatCount(usage.installed, 'model')} installed`} value={`${modelGB} GB`} />
      <Category color={colors.open} label="Documents"
        detail={formatCount(usage.collections, 'collection')} value={formatCount(usage.documents, 'file')} />
      <Category color={colors.homeNetwork} label="Search index"
        detail="Keyword + semantic passages" value={formatCount(usage.chunks, 'passage')} />
      <Category color={colors.textMuted} label="Chats & memory"
        detail={formatCount(usage.messages, 'message')} value={formatCount(usage.chats, 'chat')} />
    </View>

    {error && <Text style={[styles.caption, { color: colors.error }]}>Could not read storage usage.</Text>}

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Search embeddings</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.categoryLabel, { color: colors.text }]}>
          {embeddingModel ? embeddingModel.name : 'No embedding model installed'}
        </Text>
        <Text style={[styles.caption, { color: colors.textVariant }]}>
          {embeddingModel
            ? 'Semantic search uses this model. Rebuild after installing a different embedding model or changing many documents.'
            : 'Keyword search works without a model. Install an embedding model in Models to enable semantic search.'}
        </Text>
        {rebuild.status === 'running' && <>
          <Progress value={rebuild.done} total={rebuild.total > 0 ? rebuild.total : 1} />
          <Text style={[styles.mono, { color: colors.textVariant }]}>
            Embedding {formatCount(rebuild.done, 'passage')} of {rebuild.total > 0 ? formatCount(rebuild.total, 'passage') : '…'}
          </Text>
        </>}
        {rebuild.status === 'done' && <Text style={[styles.caption, { color: colors.sealed }]}>
          {rebuild.embedded > 0 ? `Rebuilt ${formatCount(rebuild.embedded, 'passage')}.` : 'Search embeddings are already up to date.'}
        </Text>}
        {rebuild.status === 'error' && <Notice error message={rebuild.message} />}
        <Button label={rebuild.status === 'running' ? 'Rebuilding…' : 'Rebuild search embeddings'}
          disabled={!embeddingModel || rebuild.status === 'running'}
          onPress={() => void startRebuild()} />
        {rebuild.status === 'running' && <Button quiet label="Cancel" onPress={cancelRebuild} />}
      </View>
    </View>

    <Button quiet label="Run device benchmark" onPress={() => router.push('/benchmark')} />
  </Page>;
}

function Category({ color, label, detail, value }: { color: string; label: string; detail: string; value: string }) {
  const { colors } = useTheme();
  return <View style={[styles.category, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
    <View style={styles.categoryMain}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <View style={styles.categoryText}>
        <Text style={[styles.categoryLabel, { color: colors.text }]}>{label}</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{detail}</Text>
      </View>
    </View>
    <Text style={[styles.mono, { color: colors.text }]}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 24 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  totalTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  big: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fillModel: { height: 10, borderRadius: 5 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  category: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  categoryMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  categoryText: { flex: 1, minWidth: 0, gap: 2 },
  categoryLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
});
