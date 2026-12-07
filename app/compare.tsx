import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Copy, Dialog, EmptyState, Field, MenuRow, Notice, Page, ScreenHeader } from '@/components/atelier';
import { workspace, type StoredModel } from '@/database/workspace';
import { catalogEntry, type CatalogEntry } from '@/models/catalog';
import { buildPrompt } from '@/chat/prompt';
import { llmEngine } from '@/engines/llm';
import { DEFAULT_GENERATION, loadGenerationSettings } from '@/features/generation/settings';

type Candidate = CatalogEntry & { path: string };
type Result = { modelId: string; name: string; text: string; ms: number; failed?: boolean };

function candidates(installed: StoredModel[]): Candidate[] {
  const list: Candidate[] = [];
  for (const model of installed) {
    if (model.purpose !== 'generation') continue;
    const entry = catalogEntry(model.id);
    if (entry) list.push({ ...entry, path: model.path });
  }
  return list;
}

export default function Compare() {
  const router = useRouter();
  const [options, setOptions] = useState<Candidate[]>([]);
  const [modelA, setModelA] = useState<Candidate | null>(null);
  const [modelB, setModelB] = useState<Candidate | null>(null);
  const [target, setTarget] = useState<'a' | 'b' | null>(null);
  const [prompt, setPrompt] = useState('Explain the difference between retrieval and fine-tuning in two sentences.');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultA, setResultA] = useState<Result | null>(null);
  const [resultB, setResultB] = useState<Result | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    try {
      const installed = await workspace.models.list();
      const list = candidates(installed);
      setOptions(list);
      setModelA((current) => current ?? list[0] ?? null);
      setModelB((current) => current ?? list[1] ?? null);
      setError(null);
    } catch {
      setError('Could not read installed models.');
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  async function run() {
    if (running || !modelA || !modelB || !prompt.trim()) return;
    setRunning(true);
    setError(null);
    setResultA(null);
    setResultB(null);
    const settings = await loadGenerationSettings().catch(() => ({ ...DEFAULT_GENERATION }));
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      for (const model of [modelA, modelB]) {
        if (controller.signal.aborted) break;
        const started = Date.now();
        try {
          await llmEngine.ensureLoaded({ id: model.id, path: model.path, context: model.context });
          const spec = buildPrompt(model.template, { mode: 'general', history: [], question: prompt.trim() });
          const text = await llmEngine.generate({
            prompt: spec.prompt,
            stops: spec.stops,
            maxTokens: settings.maxTokens,
            temperature: settings.temperature,
            topP: settings.topP,
            signal: controller.signal,
            onToken: () => undefined,
          });
          const result: Result = { modelId: model.id, name: model.name, ms: Date.now() - started, text: text.trim() || '(empty response)' };
          if (model.id === modelA.id) setResultA(result);
          else setResultB(result);
        } catch (failure) {
          const message = failure instanceof Error ? failure.message : 'The model could not run.';
          const result: Result = { modelId: model.id, name: model.name, ms: Date.now() - started, text: message, failed: true };
          if (model.id === modelA.id) setResultA(result);
          else setResultB(result);
        } finally {
          await llmEngine.unloadGeneration().catch(() => undefined);
        }
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  const enough = options.length >= 2;

  return <Page>
    <ScreenHeader title="Compare models" subtitle="Run the same prompt on two installed models, one at a time." onBack={() => router.canGoBack() ? router.back() : router.replace('/models')} />
    {error && <Notice error message={error} />}

    {options.length === 0 && <EmptyState title="No generation models installed" body="Install at least two generation models to compare their answers. Everything runs on this device." actionLabel="Open Models" onAction={() => router.push('/models')} />}
    {options.length === 1 && <EmptyState title="One model installed" body="Comparison needs two generation models. Install another in Models to run the same prompt side by side." actionLabel="Open Models" onAction={() => router.push('/models')} />}

    {enough && <>
      <Card>
        <Copy variant="heading">Models</Copy>
        <View style={styles.row}>
          <Button quiet label={`A · ${modelA?.name ?? 'Choose'}`} onPress={() => setTarget('a')} />
          <Button quiet label={`B · ${modelB?.name ?? 'Choose'}`} onPress={() => setTarget('b')} />
        </View>
        <Copy variant="monoSm" muted>Models run sequentially to stay within memory limits. The second runs after the first unloads.</Copy>
      </Card>

      <Card>
        <Copy variant="heading">Prompt</Copy>
        <Field label="Prompt for both models" value={prompt} onChangeText={setPrompt} multiline autoCapitalize="sentences" placeholder="Ask both models the same question" />
        <Button label={running ? 'Comparing…' : 'Compare'} disabled={running || !modelA || !modelB || !prompt.trim()} onPress={() => void run()} />
        {running && <Button quiet label="Stop" onPress={stop} />}
        <Copy variant="monoSm" muted>On-device only. No provider is used, and no network request is made.</Copy>
      </Card>

      {resultA && <ResultCard label="Model A" result={resultA} />}
      {resultB && <ResultCard label="Model B" result={resultB} />}
    </>}

    <Dialog visible={target !== null} title={target === 'a' ? 'Choose model A' : 'Choose model B'} onClose={() => setTarget(null)}>
      {options.map((option) => <MenuRow key={option.id}
        label={`${(target === 'a' ? modelA : modelB)?.id === option.id ? '✓ ' : ''}${option.name}`}
        description={`${option.quantization} · ${option.context} token context`}
        onPress={() => {
          if (target === 'a') setModelA(option);
          else if (target === 'b') setModelB(option);
          setTarget(null);
        }} />)}
      <Button quiet label="Close" onPress={() => setTarget(null)} />
    </Dialog>
  </Page>;
}

function ResultCard({ label, result }: { label: string; result: Result }) {
  return <Card>
    <View style={styles.row}>
      <Chip label={label} />
      <Chip label={`${result.ms} ms`} muted />
      {result.failed && <Chip label="Failed" />}
    </View>
    <Copy variant="label">{result.name}</Copy>
    <Copy selectable>{result.text}</Copy>
  </Card>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
});
