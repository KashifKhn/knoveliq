import type { CompletionParams, ContextParams, LlamaContext } from 'llama.rn';
import { normalize } from '@/rag/retrieval';
import { acquireGate, releaseGate } from '@/resources/gate';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';

export class EngineError extends Error {
  readonly code: 'unavailable' | 'load' | 'generate' | 'embed';

  constructor(code: EngineError['code'], message: string) {
    super(message);
    this.code = code;
  }
}

type LlamaModule = {
  initLlama(params: ContextParams, onProgress?: (progress: number) => void): Promise<LlamaContext>;
  releaseAllLlama(): Promise<void>;
};

let native: LlamaModule | undefined;

function llama(): LlamaModule {
  if (native) return native;
  try {
    native = require('llama.rn') as LlamaModule;
    return native;
  } catch {
    throw new EngineError('unavailable', 'The AI engine needs the Knoveliq native build.');
  }
}

let generation: { key: string; context: LlamaContext } | undefined;
let embedding: { key: string; context: LlamaContext } | undefined;
let releaseSequence = 0;

async function release(entry: { context: LlamaContext } | undefined) {
  if (!entry) return;
  await Promise.resolve(entry.context.release()).catch(() => undefined);
}

async function init(params: ContextParams): Promise<LlamaContext> {
  try {
    return await llama().initLlama(params);
  } catch (error) {
    if (error instanceof EngineError) throw error;
    const message = error instanceof Error ? error.message : 'unknown';
    throw new EngineError('load', `The model could not be loaded (${message}).`);
  }
}

function aborted(): Error {
  const error = new Error('Generation stopped.');
  error.name = 'AbortError';
  return error;
}

export type EngineModel = { id: string; path: string; context: number };

export type GenerateInput = {
  prompt: string;
  stops: readonly string[];
  maxTokens: number;
  temperature?: number;
  topP?: number;
  signal: AbortSignal;
  onToken: (token: string) => void;
};

export type GenerationLease = {
  countTokens(text: string): Promise<number>;
  generate(input: GenerateInput): Promise<string>;
};

async function loadGeneration(entry: EngineModel): Promise<void> {
  const key = `generation:${entry.id}`;
  if (generation?.key === key) return;
  beginHeavyWork();
  try {
    const previous = generation;
    generation = undefined;
    await release(previous);
    generation = { key, context: await init({ model: entry.path, n_ctx: entry.context, n_batch: 512 }) };
  } finally {
    endHeavyWork();
  }
}

async function countTokensCurrent(text: string): Promise<number> {
  const current = generation;
  if (!current) throw new EngineError('generate', 'No generation model is loaded.');
  const result = await current.context.tokenize(text);
  return result.tokens.length;
}

async function generateCurrent(input: GenerateInput): Promise<string> {
  if (input.signal.aborted) throw aborted();
  const current = generation;
  if (!current) throw new EngineError('generate', 'No generation model is loaded.');
  beginHeavyWork();
  try {
    const context = current.context;
    const onAbort = () => {
      try {
        void Promise.resolve(context.stopCompletion()).catch(() => undefined);
      } catch {
        return;
      }
    };
    input.signal.addEventListener('abort', onAbort, { once: true });
    const params: CompletionParams = {
      prompt: input.prompt,
      stop: [...input.stops],
      n_predict: input.maxTokens,
      temperature: input.temperature,
      top_p: input.topP,
    };
    try {
      const result = await context.completion(params, (data) => {
        if (data.token) input.onToken(data.token);
      });
      return result.text ?? '';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return '';
      const message = error instanceof Error ? error.message : 'unknown';
      throw new EngineError('generate', `Generation failed (${message}).`);
    } finally {
      input.signal.removeEventListener('abort', onAbort);
    }
  } finally {
    endHeavyWork();
  }
}

export const llmEngine = {
  async ensureLoaded(entry: EngineModel) {
    const key = `generation:${entry.id}`;
    if (generation?.key === key) return;
    const owner = `load:${key}:${++releaseSequence}`;
    await acquireGate(owner);
    try {
      await loadGeneration(entry);
    } finally {
      releaseGate(owner);
    }
  },

  async countTokens(text: string): Promise<number> {
    const owner = `tokens:${++releaseSequence}`;
    await acquireGate(owner);
    try {
      return await countTokensCurrent(text);
    } finally {
      releaseGate(owner);
    }
  },

  async generate(input: GenerateInput): Promise<string> {
    if (input.signal.aborted) throw aborted();
    if (!generation) throw new EngineError('generate', 'No generation model is loaded.');
    const expectedKey = generation.key;
    const owner = `generate:${expectedKey}:${++releaseSequence}`;
    await acquireGate(owner, input.signal);
    try {
      if (input.signal.aborted) throw aborted();
      if (!generation || generation.key !== expectedKey) {
        throw new EngineError('generate', 'The loaded model changed. Try again.');
      }
      return await generateCurrent(input);
    } finally {
      releaseGate(owner);
    }
  },

  async withGenerationLease<T>(entry: EngineModel, task: (lease: GenerationLease) => Promise<T>, signal?: AbortSignal): Promise<T> {
    const owner = `lease:${++releaseSequence}`;
    await acquireGate(owner, signal);
    try {
      await loadGeneration(entry);
      if (signal?.aborted) throw aborted();
      return await task({ countTokens: countTokensCurrent, generate: generateCurrent });
    } finally {
      releaseGate(owner);
    }
  },

  async unloadGeneration() {
    const owner = `unload:generation:${++releaseSequence}`;
    await acquireGate(owner);
    try {
      await release(generation);
      generation = undefined;
    } finally {
      releaseGate(owner);
    }
  },
};

export const embeddingEngine = {
  async ensureLoaded(entry: EngineModel) {
    const key = `embedding:${entry.id}`;
    if (embedding?.key === key) return;
    beginHeavyWork();
    try {
      const previous = embedding;
      embedding = undefined;
      await release(previous);
      embedding = { key, context: await init({ model: entry.path, n_ctx: entry.context, n_batch: 512, embedding: true }) };
    } finally {
      endHeavyWork();
    }
  },

  async embed(texts: readonly string[]): Promise<Float32Array[]> {
    if (!embedding) throw new EngineError('embed', 'No embedding model is loaded.');
    beginHeavyWork();
    try {
      const vectors: Float32Array[] = [];
      for (const text of texts) {
        const result = await embedding.context.embedding(text);
        vectors.push(normalize(Float32Array.from(result.embedding)));
      }
      return vectors;
    } finally {
      endHeavyWork();
    }
  },

  async unload() {
    await release(embedding);
    embedding = undefined;
  },
};

export async function releaseAllEngines(): Promise<void> {
  const owner = `release:${++releaseSequence}`;
  await acquireGate(owner);
  try {
    try {
      await Promise.resolve(llama().releaseAllLlama()).catch(() => undefined);
    } catch {
      // The native module may be absent; cleanup is best-effort.
    }
    generation = undefined;
    embedding = undefined;
  } finally {
    releaseGate(owner);
  }
}
