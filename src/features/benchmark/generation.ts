import { llmEngine } from '@/engines/llm';
import { catalogEntry } from '@/models/catalog';
import { workspace } from '@/database/workspace';
import { loadGenerationSettings } from '@/features/generation/settings';
import { buildPrompt } from '@/chat/prompt';

export type GenerationBenchmark = {
  modelId: string;
  modelName: string;
  loadMs: number;
  firstTokenMs: number;
  totalMs: number;
  tokens: number;
  tokensPerSecond: number;
  text: string;
};

export async function benchmarkGeneration(input: { signal?: AbortSignal; onToken?: (tokens: number) => void } = {}): Promise<GenerationBenchmark | null> {
  const installed = await workspace.models.list();
  const model = installed.find((row) => row.purpose === 'generation');
  if (!model) return null;
  const entry = catalogEntry(model.id);
  if (!entry) return null;
  const settings = await loadGenerationSettings().catch(() => undefined);

  const loadStart = Date.now();
  await llmEngine.ensureLoaded({ id: model.id, path: model.path, context: entry.context });
  const loadMs = Date.now() - loadStart;

  const spec = buildPrompt(entry.template, {
    mode: 'general',
    history: [],
    question: 'List three benefits of local-first software in one short sentence each.',
  });

  let tokens = 0;
  let firstTokenAt: number | null = null;
  const start = Date.now();
  try {
    const text = await llmEngine.generate({
      prompt: spec.prompt,
      stops: spec.stops,
      maxTokens: Math.min(settings?.maxTokens ?? 128, 128),
      temperature: settings?.temperature,
      topP: settings?.topP,
      signal: input.signal ?? new AbortController().signal,
      onToken: () => {
        tokens += 1;
        if (firstTokenAt === null) firstTokenAt = Date.now();
        input.onToken?.(tokens);
      },
    });
    const totalMs = Date.now() - start;
    return {
      modelId: model.id,
      modelName: entry.name,
      loadMs,
      firstTokenMs: firstTokenAt === null ? totalMs : firstTokenAt - start,
      totalMs,
      tokens,
      tokensPerSecond: totalMs > 0 ? Math.round((tokens / totalMs) * 1000 * 10) / 10 : 0,
      text: text.trim(),
    };
  } finally {
    await llmEngine.unloadGeneration().catch(() => undefined);
  }
}
