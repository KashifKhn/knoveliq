import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Paths } from 'expo-file-system';
import { Button, Field, Notice, Page } from '@/components/atelier';
import { Icon, Tag } from '@/components/shell';
import { workspace } from '@/database/workspace';
import { catalogEntry, modelCatalog } from '@/models/catalog';
import { benchmarkGeneration, type GenerationBenchmark } from '@/features/benchmark/generation';
import { checkVectorEngine, type VectorEngineCheck } from '@/features/benchmark/vector';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

type Run = {
  at: number;
  documents: number;
  chunks: number;
  chats: number;
  query: string;
  searchMs: number;
  listMs: number;
  searchSamples: number[];
  listSamples: number[];
};

const GB = 1024 * 1024 * 1024;

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

export default function Benchmark() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const [query, setQuery] = useState('the');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [hasGeneration, setHasGeneration] = useState<boolean | null>(null);
  const [gen, setGen] = useState<GenerationBenchmark | null>(null);
  const [genRunning, setGenRunning] = useState(false);
  const [genError, setGenError] = useState(false);
  const [disk, setDisk] = useState<number | null>(null);
  const [vectors, setVectors] = useState<VectorEngineCheck | null>(null);
  const genAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    try {
      setDisk(Paths.availableDiskSpace);
    } catch {
      setDisk(null);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    void workspace.models.list().then((rows) => {
      if (active) setHasGeneration(rows.some((row) => row.purpose === 'generation'));
    }).catch(() => { if (active) setHasGeneration(false); });
    return () => { active = false; };
  }, []));

  async function measure() {
    if (running) return;
    setRunning(true);
    setError(false);
    try {
      const counts = (await workspace.stats.storage()) ?? { documents: 0, chunks: 0, chats: 0, messages: 0 };
      const term = query.trim() || 'the';
      const searchSamples: number[] = [];
      for (let index = 0; index < 3; index++) {
        const started = Date.now();
        await workspace.list(term);
        searchSamples.push(Date.now() - started);
      }
      const listSamples: number[] = [];
      for (let index = 0; index < 3; index++) {
        const started = Date.now();
        await workspace.documents.listWithStatus('');
        listSamples.push(Date.now() - started);
      }
      setRun({
        at: Date.now(),
        documents: counts.documents,
        chunks: counts.chunks,
        chats: counts.chats,
        query: term,
        searchMs: median(searchSamples),
        listMs: median(listSamples),
        searchSamples,
        listSamples,
      });
      setVectors(await checkVectorEngine().catch(() => null));
    } catch {
      setError(true);
    } finally {
      setRunning(false);
    }
  }

  async function runGeneration() {
    if (genRunning) return;
    setGenRunning(true);
    setGenError(false);
    const controller = new AbortController();
    genAbort.current = controller;
    try {
      const result = await benchmarkGeneration({ signal: controller.signal });
      if (result) setGen(result);
      else setGenError(true);
    } catch {
      if (!controller.signal.aborted) setGenError(true);
    } finally {
      setGenRunning(false);
      genAbort.current = null;
    }
  }

  async function quick() {
    if (running || genRunning) return;
    await measure();
    if (hasGeneration) await runGeneration();
  }

  const installedModel = gen ? catalogEntry(gen.modelId) : undefined;
  const recommended = modelCatalog.filter((entry) => entry.purpose === 'generation');

  return <Page contentStyle={styles.page}
    overlay={<View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      <Button label={running || genRunning ? 'Measuring…' : 'Run quick benchmark'} disabled={running || genRunning} onPress={() => void quick()} />
    </View>}>
    <View style={styles.topBar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>Device &amp; Benchmark</Text>
      <Text style={[styles.mono, { color: colors.sealed }]}>On-device</Text>
    </View>

    <View style={styles.section}>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>This device</Text>
          <Text style={[styles.mono, { color: colors.accent }]}>Private Atelier</Text>
        </View>
        <View style={styles.tiles}>
          <View style={[styles.tile, { backgroundColor: colors.container }]}>
            <Text style={[styles.tileLabel, { color: colors.textVariant }]}>Available storage</Text>
            <Text style={[styles.tileValue, { color: colors.text }]}>{disk !== null ? `${(disk / GB).toFixed(1)} GB` : '—'}</Text>
          </View>
          <View style={[styles.tile, { backgroundColor: colors.container }]}>
            <Text style={[styles.tileLabel, { color: colors.textVariant }]}>Library</Text>
            <Text style={[styles.tileValue, { color: colors.text }]}>{run ? `${run.documents} docs` : '—'}</Text>
          </View>
        </View>
      </View>
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Retrieval engine</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>{vectors?.engine === 'native' ? 'Native sqlite-vec' : 'Not available'}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>{vectors ? `${vectors.vectors} vectors` : 'Not checked'}</Text>
        </View>
        <Text style={[styles.body, { color: colors.textVariant }]}>{vectorSummary(vectors)}</Text>
      </View>
    </View>

    <View style={[styles.card, styles.measuredCard, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardTop}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Measured speed</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{run ? new Date(run.at).toLocaleDateString() : 'Not run yet'}</Text>
      </View>
      <View style={[styles.measured, { borderTopColor: colors.outline, borderBottomColor: colors.outline }]}>
        <View style={styles.measuredMain}>
          <Text style={[styles.big, { color: colors.accent }]}>{gen ? gen.tokensPerSecond.toFixed(1) : run ? String(run.searchMs) : '—'}</Text>
          <Text style={[styles.tileLabel, { color: colors.textVariant }]}>{gen ? `Tokens / sec (${gen.modelName})` : run ? 'Keyword search ms' : 'Run a benchmark to measure'}</Text>
        </View>
        <View style={styles.measuredSide}>
          <Text style={[styles.mono, { color: colors.text }]}>{gen ? `${(gen.firstTokenMs / 1000).toFixed(2)}s TTFT` : run ? `${run.listMs} ms list` : '—'}</Text>
          <Text style={[styles.tileLabel, { color: colors.textVariant }]}>{gen ? 'Time to first token' : 'Library listing'}</Text>
        </View>
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        {gen
          ? `${gen.tokens} tokens · ${gen.totalMs} ms total · load ${gen.loadMs} ms. Measured on this build; thermals and memory vary by device.`
          : 'Keyword search and library listing run against your real encrypted workspace, three runs, median. Install a generation model to measure tokens per second.'}
      </Text>
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Recommended for you</Text>
      {recommended.map((entry) => {
        const installed = gen?.modelId === entry.id || (hasGeneration === true && gen?.modelId === entry.id);
        return <Pressable key={entry.id} accessibilityRole="button" onPress={() => router.navigate('/models')}
          style={({ pressed }) => [styles.recommended, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
          <View style={styles.recommendedMain}>
            <Text style={[styles.recommendedTitle, { color: colors.text }]} numberOfLines={1}>{entry.name}</Text>
            <Text style={[styles.mono, { color: colors.textVariant }]}>{(entry.size / GB).toFixed(1)} GB · {entry.minRamGB} GB RAM</Text>
          </View>
          <Tag label={installed ? 'Installed' : entry.minRamGB >= 6 ? 'May be slow' : 'Optimal'} tone={entry.minRamGB >= 6 && !installed ? 'warning' : 'sealed'} />
        </Pressable>;
      })}
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Controls</Text>
      <Field label="Search term" value={query} onChangeText={setQuery} placeholder="A word from your library" autoCapitalize="none" />
      <Button quiet label={running ? 'Measuring…' : 'Run workspace benchmark'} disabled={running} onPress={() => void measure()} />
      {error && <Notice error message="The workspace benchmark could not run. Try again." />}
      {hasGeneration === false && <Notice message="Install a generation model in Models to measure local generation." />}
      <Button quiet label={genRunning ? 'Benchmarking…' : gen ? 'Re-run generation benchmark' : 'Run generation benchmark'} disabled={genRunning || hasGeneration === false} onPress={() => void runGeneration()} />
      {genRunning && <Button quiet label="Stop" onPress={() => genAbort.current?.abort()} />}
      {genError && <Notice error message="The generation benchmark could not run. Check the installed model." />}
    </View>

    {run && <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Last workspace run</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.body, { color: colors.textVariant }]}>Query “{run.query}” · search median {run.searchMs} ms · list median {run.listMs} ms</Text>
        <Text style={[styles.mono, { color: colors.textMuted }]}>Search samples: {run.searchSamples.join(', ')} ms</Text>
        <Text style={[styles.mono, { color: colors.textMuted }]}>List samples: {run.listSamples.join(', ')} ms</Text>
        <Text style={[styles.mono, { color: colors.textMuted }]}>{formatCount(run.documents, 'document')} · {formatCount(run.chunks, 'passage')} · {formatCount(run.chats, 'chat')}</Text>
      </View>
    </View>}

    {gen && <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Last generation output</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{installedModel?.name ?? gen.modelName} · {gen.modelId}</Text>
        <Text numberOfLines={6} style={[styles.body, { color: colors.text }]}>{gen.text || '(empty response)'}</Text>
      </View>
    </View>}
  </Page>;
}

function vectorSummary(check: VectorEngineCheck | null): string {
  if (!check) return 'Run the workspace benchmark with an embedding model installed to compare native cosine search with the JavaScript reference.';
  if (check.engine === 'native') {
    const order = check.sameOrder ? 'broad order matches' : 'broad order differs';
    const scope = check.sameScopeOrder === null ? '' : check.sameScopeOrder ? ' · scoped order matches' : ' · scoped order differs';
    const delta = check.maxSimilarityDelta === null ? '—' : check.maxSimilarityDelta.toExponential(1);
    const production = check.productionEngine === 'native' ? 'production path native' : check.productionEngine === 'js' ? 'production path reference' : 'production path unchecked';
    return `${check.nativeCount ?? 0} native / ${check.referenceCount ?? 0} reference · ${order}${scope} · ${production} · max similarity delta ${delta} · ${check.nativeMs ?? 0} ms vs ${check.referenceMs ?? 0} ms.`;
  }
  const production = check.productionEngine === 'js' ? ' Production path: reference.' : check.productionEngine === 'native' ? ' Production path: native.' : '';
  switch (check.reason) {
    case 'no-embedding-model': return 'Install an embedding model to enable semantic retrieval.';
    case 'no-vectors': return 'Index a document after installing an embedding model.';
    case 'not-bundled': return `This build does not include sqlite-vec; semantic search uses the reference path.${production}`;
    case 'load-failed': return `The native extension did not load; semantic search uses the reference path.${production}`;
    case 'query-failed': return `The native query failed; semantic search uses the reference path.${production}`;
    default: return 'Semantic retrieval is not available on this build.';
  }
}

const styles = StyleSheet.create({
  page: { paddingTop: 12, paddingBottom: 120, gap: 24 },
  topBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  section: { gap: 12 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  measuredCard: { gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: { flex: 1, borderRadius: 12, padding: 12, gap: 4 },
  tileLabel: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  tileValue: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 14, lineHeight: 18 },
  measured: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  measuredMain: { flex: 1, gap: 2 },
  measuredSide: { alignItems: 'flex-end', gap: 2 },
  big: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  recommended: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  recommendedMain: { flex: 1, minWidth: 0, gap: 2 },
  recommendedTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
