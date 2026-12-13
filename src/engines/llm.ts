import type { CompletionParams, ContextParams, LlamaContext } from 'llama.rn';
import { normalize } from '@/rag/retrieval';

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

async function release(entry: { context: LlamaContext } | undefined) {
  if (!entry) return;
  await Promise.resolve(entry.context.release()).catch(() => undefined);
}

async function load(key: string, params: ContextParams, current: { key: string; context: LlamaContext } | undefined) {
  if (current?.key === key) return current;
  await release(current);
  try {
    const context = await llama().initLlama(params);
    return { key, context };
  } catch (error) {
    if (error instanceof EngineError) throw error;
    const message = error instanceof Error ? error.message : 'unknown';
    throw new EngineError('load', `The model could not be loaded (${message}).`);
  }
}

export type EngineModel = { id: string; path: string; context: number };

export const llmEngine = {
  async ensureLoaded(entry: EngineModel) {
    generation = await load(`generation:${entry.id}`, { model: entry.path, n_ctx: entry.context, n_batch: 512 }, generation);
  },

  async countTokens(text: string): Promise<number> {
    if (!generation) throw new EngineError('generate', 'No generation model is loaded.');
    const result = await generation.context.tokenize(text);
    return result.tokens.length;
  },

  async generate(input: { prompt: string; stops: readonly string[]; maxTokens: number; temperature?: number; topP?: number; signal: AbortSignal; onToken: (token: string) => void }): Promise<string> {
    if (!generation) throw new EngineError('generate', 'No generation model is loaded.');
    const context = generation.context;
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
  },

  async unloadGeneration() {
    await release(generation);
    generation = undefined;
  },
};

export const embeddingEngine = {
  async ensureLoaded(entry: EngineModel) {
    embedding = await load(`embedding:${entry.id}`, { model: entry.path, n_ctx: entry.context, n_batch: 512, embedding: true }, embedding);
  },

  async embed(texts: readonly string[]): Promise<Float32Array[]> {
    if (!embedding) throw new EngineError('embed', 'No embedding model is loaded.');
    const vectors: Float32Array[] = [];
    for (const text of texts) {
      const result = await embedding.context.embedding(text);
      vectors.push(normalize(Float32Array.from(result.embedding)));
    }
    return vectors;
  },

  async unload() {
    await release(embedding);
    embedding = undefined;
  },
};

export async function releaseAllEngines(): Promise<void> {
  await Promise.resolve(llama().releaseAllLlama()).catch(() => undefined);
  generation = undefined;
  embedding = undefined;
}
