import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Button, Card, Copy, Field, Notice, Page, ScreenHeader, Stat } from '@/components/atelier';
import { workspace } from '@/database/workspace';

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

  return <Page>
    <ScreenHeader title="Device benchmark" subtitle="Measure local database and search latency on this device." onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    <Card>
      <Copy variant="heading">What this measures</Copy>
      <Copy muted>Keyword search and library listing latency against your real encrypted workspace. Each is run three times and the median is shown. This is a measurement, not a performance guarantee; generation tokens-per-second and thermals need a physical device.</Copy>
    </Card>

    <Field label="Search term" value={query} onChangeText={setQuery} placeholder="A word from your library" autoCapitalize="none" />
    <Button label={running ? 'Measuring…' : 'Run benchmark'} disabled={running} onPress={() => void measure()} />
    {error && <Notice error message="The benchmark could not run. Try again." />}

    {run && <>
      <Card>
        <Copy variant="heading">Result</Copy>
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

    <Button quiet label="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
  </Page>;
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 12 },
});
