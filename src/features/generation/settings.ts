import { workspace } from '@/database/workspace';

export type GenerationSettings = { temperature: number; topP: number; maxTokens: number };

export const DEFAULT_GENERATION: GenerationSettings = { temperature: 0.7, topP: 0.9, maxTokens: 512 };

const KEY = 'generation';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function clampGeneration(input: Partial<GenerationSettings>): GenerationSettings {
  return {
    temperature: clamp(typeof input.temperature === 'number' && Number.isFinite(input.temperature) ? input.temperature : DEFAULT_GENERATION.temperature, 0, 1.5),
    topP: clamp(typeof input.topP === 'number' && Number.isFinite(input.topP) ? input.topP : DEFAULT_GENERATION.topP, 0.1, 1),
    maxTokens: Math.round(clamp(typeof input.maxTokens === 'number' && Number.isFinite(input.maxTokens) ? input.maxTokens : DEFAULT_GENERATION.maxTokens, 64, 2048)),
  };
}

export async function loadGenerationSettings(): Promise<GenerationSettings> {
  const preferences = await workspace.preferences();
  const raw = preferences.get(KEY);
  if (!raw) return { ...DEFAULT_GENERATION };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null) return clampGeneration(parsed as Partial<GenerationSettings>);
  } catch {
    return { ...DEFAULT_GENERATION };
  }
  return { ...DEFAULT_GENERATION };
}

export async function saveGenerationSettings(settings: GenerationSettings) {
  await workspace.savePreference(KEY, JSON.stringify(clampGeneration(settings)));
}
