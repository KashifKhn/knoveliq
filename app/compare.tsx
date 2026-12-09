import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Dialog, EmptyState, Field, MenuRow, Notice, Page } from '@/components/atelier';
import { Icon } from '@/components/shell';
import { workspace, type StoredModel } from '@/database/workspace';
import { catalogEntry, type CatalogEntry } from '@/models/catalog';
import { buildPrompt } from '@/chat/prompt';
import { llmEngine } from '@/engines/llm';
import { DEFAULT_GENERATION, loadGenerationSettings } from '@/features/generation/settings';
import { useTheme } from '@/theme';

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
  const { colors, dark } = useTheme();
  const [options, setOptions] = useState<Candidate[]>([]);
  const [modelA, setModelA] = useState<Candidate | null>(null);
  const [modelB, setModelB] = useState<Candidate | null>(null);
  const [target, setTarget] = useState<'a' | 'b' | null>(null);
  const [prompt, setPrompt] = useState('Explain the difference between retrieval and fine-tuning in two sentences.');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultA, setResultA] = useState<Result | null>(null);
  const [resultB, setResultB] = useState<Result | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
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

  async function saveNote(result: Result) {
    const savedNote = await workspace.notes.create(`${result.name} comparison`, result.text).catch(() => false);
    setSaved(savedNote ? 'Response saved to Study → Notes.' : 'Could not save this response.');
  }

  const enough = options.length >= 2;

  return <Page contentStyle={styles.page}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/models'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <View style={styles.headerMain}>
        <Text accessibilityRole="header" style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>Compare models</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>Same prompt · 2 responses</Text>
      </View>
    </View>

    {error && <Notice error message={error} />}
    {saved && <Notice message={saved} />}
    {options.length < 2 && <EmptyState title={options.length === 0 ? 'No generation models installed' : 'One model installed'}
      body={options.length === 0 ? 'Install at least two generation models to compare their answers. Everything runs on this device.' : 'Comparison needs two generation models. Install another in Models to run the same prompt side by side.'}
      actionLabel="Open Models" onAction={() => router.push('/models')} />}

    {enough && <>
      <View style={[styles.promptCard, { borderColor: colors.outline, backgroundColor: colors.container }]}>
        <Text style={[styles.eyebrow, { color: colors.textVariant }]}>PROMPT FOR BOTH</Text>
        <Field label="Prompt" value={prompt} onChangeText={setPrompt} multiline autoCapitalize="sentences" placeholder="Ask both models the same question" />
      </View>

      <View style={styles.modelRow}>
        <ModelButton label="A" name={modelA?.name ?? 'Choose'} onPress={() => setTarget('a')} />
        <ModelButton label="B" name={modelB?.name ?? 'Choose'} onPress={() => setTarget('b')} />
      </View>

      <Button label={running ? 'Comparing…' : 'Compare'} disabled={running || !modelA || !modelB || !prompt.trim()} onPress={() => void run()} />
      {running && <Button quiet label="Stop" onPress={() => abortRef.current?.abort()} />}
      <Text style={[styles.caption, { color: colors.textVariant }]}>Models run one at a time to stay within memory limits. On-device only; no provider or network request.</Text>

      {resultA && <ResultCard result={resultA} border={colors.gold} onSave={() => void saveNote(resultA)} />}
      {resultB && <ResultCard result={resultB} border={colors.outline} onSave={() => void saveNote(resultB)} />}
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

function ModelButton({ label, name, onPress }: { label: string; name: string; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Model ${label}: ${name}`} onPress={onPress}
    style={({ pressed }) => [styles.modelButton, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
    <Text style={[styles.modelLabel, { color: colors.accent }]}>{label}</Text>
    <Text numberOfLines={1} style={[styles.modelName, { color: colors.text }]}>{name}</Text>
    <Icon name="chevron-down" size={16} color={colors.textVariant} />
  </Pressable>;
}

function ResultCard({ result, border, onSave }: { result: Result; border: string; onSave: () => void }) {
  const { colors } = useTheme();
  return <View style={[styles.resultCard, { borderColor: border, backgroundColor: colors.containerLow }]}>
    <View style={styles.resultTop}>
      <View style={styles.resultName}>
        <Icon name={result.failed ? 'alert-circle-outline' : 'shield-check-outline'} size={16} color={result.failed ? colors.error : colors.sealed} />
        <Text numberOfLines={1} style={[styles.resultTitle, { color: colors.text }]}>{result.name}</Text>
      </View>
      <Text style={[styles.mono, { color: result.failed ? colors.error : colors.sealed }]}>{result.ms} ms · {result.failed ? 'Failed' : 'Sealed'}</Text>
    </View>
    <Text selectable style={[styles.resultBody, { color: result.failed ? colors.error : colors.text }]}>{result.text}</Text>
    <View style={[styles.resultFooter, { borderTopColor: colors.outline }]}>
      <Text style={[styles.mono, { color: colors.textVariant }]}>{result.failed ? 'This model could not finish' : 'Answered on this device'}</Text>
      <Pressable accessibilityRole="button" onPress={onSave} hitSlop={8}>
        <Text style={[styles.saveLink, { color: colors.accent }]}>Save as note</Text>
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerMain: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  promptCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  eyebrow: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  modelRow: { flexDirection: 'row', gap: 12 },
  modelButton: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, minHeight: 48 },
  modelLabel: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  modelName: { flex: 1, fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  resultCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  resultTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  resultName: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 },
  resultTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24, flexShrink: 1 },
  resultBody: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  resultFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8 },
  saveLink: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
});
