import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Button, Card, Copy, Field, Notice, Page, ScreenHeader, Stat } from '@/components/atelier';
import { workspace } from '@/database/workspace';
import { benchmarkGeneration, type GenerationBenchmark } from '@/features/benchmark/generation';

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

const median = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

export default function Benchmark() {
  const router = useRouter();
  const [query, setQuery] = useState('the');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState(false);
  const [run, setRun] = useState<Run | null>(null);
  const [hasGeneration, setHasGeneration] = useState<boolean | null>(null);
  const [gen, setGen] = useState<GenerationBenchmark | null>(null);
  const [genRunning, setGenRunning] = useState(false);
  const [genError, setGenError] = useState(false);
  const genAbort = useRef<AbortController | null>(null);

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

  return <Page>
    <ScreenHeader title="Device benchmark" subtitle="Measure local database, search and generation performance." onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    <Card>
      <Copy variant="heading">What this measures</Copy>
      <Copy muted>Keyword search and library listing latency against your real encrypted workspace (three runs, median). The generation harness loads the installed on-device model, runs a fixed prompt and reports load time, time to first token and tokens per second. These are measurements, not guarantees; thermals and memory need a physical device.</Copy>
    </Card>

    <Field label="Search term" value={query} onChangeText={setQuery} placeholder="A word from your library" autoCapitalize="none" />
    <Button label={running ? 'Measuring…' : 'Run workspace benchmark'} disabled={running} onPress={() => void measure()} />
    {error && <Notice error message="The workspace benchmark could not run. Try again." />}

    {run && <>
      <Card>
        <Copy variant="heading">Workspace result</Copy>
        <Copy variant="monoSm" muted>{new Date(run.at).toLocaleString()}</Copy>
        <View style={styles.stats}>
          <Stat label="documents" value={String(run.documents)} />
          <Stat label="passages" value={String(run.chunks)} />
          <Stat label="chats" value={String(run.chats)} />
        </View>
      </Card>
      <Card>
        <Copy variant="heading">Keyword search</Copy>
        <Copy muted>Query “{run.query}” · median {run.searchMs} ms over 3 runs</Copy>
        <Copy variant="monoSm" muted>Samples: {run.searchSamples.join(', ')} ms</Copy>
      </Card>
      <Card>
        <Copy variant="heading">Library listing</Copy>
        <Copy muted>Median {run.listMs} ms over 3 runs</Copy>
        <Copy variant="monoSm" muted>Samples: {run.listSamples.join(', ')} ms</Copy>
      </Card>
    </>}

    <Card>
      <Copy variant="heading">Generation</Copy>
      <Copy muted>Fixed prompt on the installed generation model. Records load time, time to first token, tokens and tokens per second.</Copy>
      {hasGeneration === false && <Notice message="Install a generation model in Models to measure local generation." />}
      <Button label={genRunning ? 'Benchmarking…' : 'Run generation benchmark'} disabled={genRunning || hasGeneration === false} onPress={() => void runGeneration()} />
      {genRunning && <Button quiet label="Stop" onPress={() => genAbort.current?.abort()} />}
      {genError && <Notice error message="The generation benchmark could not run. Check the installed model." />}
    </Card>

    {gen && <Card>
      <Copy variant="heading">Generation result</Copy>
      <Copy variant="monoSm" muted>{gen.modelName} · {gen.modelId}</Copy>
      <View style={styles.stats}>
        <Stat label="load ms" value={String(gen.loadMs)} />
        <Stat label="first token ms" value={String(gen.firstTokenMs)} />
        <Stat label="tokens/sec" value={gen.tokensPerSecond.toFixed(1)} />
      </View>
      <Copy variant="monoSm" muted>{gen.tokens} tokens · {gen.totalMs} ms total</Copy>
      <Copy muted numberOfLines={6}>{gen.text || '(empty response)'}</Copy>
    </Card>}

    <Button quiet label="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
  </Page>;
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 12 },
});
