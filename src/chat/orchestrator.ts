import { embeddingEngine } from '@/engines/llm';
import { acquireGate, releaseGate } from '@/resources/gate';
import { catalogEntry } from '@/models/catalog';
import { composeSystem, type ChatMode } from './prompt';
import { resolveGenerationScope } from './scope';
import { currentEmbeddingModel, retrieve } from '@/rag/search';
import type { Evidence } from '@/rag/citations';
import { evidenceIsSufficient } from '@/rag/sufficiency';
import { buildRemoteRequest, type ApiFormat, type RemoteRequest, type RemoteTurn } from '@/privacy/payload';

export type { ChatMode };

let querySequence = 0;

export type GenerationPlan = {
  evidence: Evidence[];
  localOnly: Set<number>;
  abstain: boolean;
};

export async function prepareGeneration(input: {
  mode: ChatMode;
  question: string;
  documentIds: readonly number[];
  signal?: AbortSignal;
}): Promise<GenerationPlan> {
  if (input.signal?.aborted) throw new Error('Stopped.');
  const scope = resolveGenerationScope(input.mode, input.documentIds);
  if (!scope.search) return { evidence: [], localOnly: new Set(), abstain: scope.abstain };
  let questionVector: Float32Array | undefined;
  const model = await currentEmbeddingModel();
  const entry = model ? catalogEntry(model.id) : undefined;
  if (model && entry?.embeddingDim) {
    const owner = `query:${++querySequence}`;
    await acquireGate(owner, input.signal);
    try {
      await embeddingEngine.ensureLoaded({ id: model.id, path: model.path, context: entry.context });
      if (input.signal?.aborted) throw new Error('Stopped.');
      const vectors = await embeddingEngine.embed([input.question]);
      questionVector = vectors[0];
    } finally {
      await embeddingEngine.unload().catch(() => undefined);
      releaseGate(owner);
    }
  }
  if (input.signal?.aborted) throw new Error('Stopped.');
  const result = await retrieve({ query: input.question, documentIds: [...input.documentIds], questionVector });
  if (input.signal?.aborted) throw new Error('Stopped.');
  const abstain = input.mode === 'documents' && !evidenceIsSufficient(input.question, result.evidence);
  return { evidence: result.evidence, localOnly: result.localOnly, abstain };
}

export function prepareRemote(input: {
  endpoint: string;
  format: ApiFormat;
  model: string;
  mode: ChatMode;
  question: string;
  history: readonly RemoteTurn[];
  evidence: readonly Evidence[];
  localOnly: ReadonlySet<number>;
  system?: string;
  memory?: readonly string[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
}): RemoteRequest {
  const system = composeSystem(input.mode, input.system, input.memory);
  return buildRemoteRequest({
    endpoint: input.endpoint,
    format: input.format,
    model: input.model,
    system,
    history: input.history,
    question: input.question,
    sources: input.evidence.map((entry) => ({
      text: `${entry.documentName}: ${entry.excerpt}`,
      restricted: input.localOnly.has(entry.documentId),
    })),
    maxTokens: input.maxTokens,
    temperature: input.temperature,
    topP: input.topP,
  });
}
