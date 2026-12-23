import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { getItemAsync } from 'expo-secure-store';
import { workspace, type MessageRow } from '@/database/workspace';
import { catalogEntry } from '@/models/catalog';
import { llmEngine, type EngineModel } from '@/engines/llm';
import { buildPrompt, abstainMessage, type ChatMode } from '@/chat/prompt';
import { PROVIDER_REQUESTS_ENABLED } from '@/pilot';
import { historyHasRestricted, selectHistory, type HistoryTurn } from '@/chat/history';
import { hydrateTurnIds, regeneratePlan, undoPlan } from '@/chat/turns';
import { mergeLoadedMessages } from '@/chat/load-guard';
import { resolveQuery } from '@/chat/query';
import { permittedFacts, permittedText, type ClassifiedText } from '@/chat/provenance';
import { contextCharBudget, fitEvidence, fitHistory, fitPromptToTokens } from '@/chat/budget';
import { chooseGenerationModel } from './model-selection';
import { prepareGeneration, prepareRemote } from '@/chat/orchestrator';
import { answerRestriction, applyCitations, type Evidence } from '@/rag/citations';
import { approve, currentMode, isSealed, payloadDigest, revokeApproval } from '@/privacy/gateway';
import { providerSignature, type ProviderIdentity } from '@/privacy/provider';
import { chatConsentKey, grantChatConsent, hasChatConsent, revokeChatConsent } from '@/privacy/chat-consent';
import { streamProviderChat, ProviderError } from '@/providers/adapter';
import { providerEndpoint, type ApiFormat } from '@/providers/wire';
import { useWorkspace } from '@/features/workspace/state';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';
import { trackAbortable } from '@/resources/cancellation';
import { DEFAULT_GENERATION, loadGenerationSettings, type GenerationSettings } from '@/features/generation/settings';

export type UiMessage = Omit<MessageRow, 'id' | 'createdAt'> & { key: string; dbId?: number; unverified?: boolean };

type Destination = 'local' | 'provider';

type Consent = {
  assistantKey: string;
  endpoint: string;
  body: string;
  provider: ProviderIdentity;
  signature: string;
  format: ApiFormat;
  mode: 'cloud' | 'home';
  providerLabel: string;
  providerModel: string;
  evidence: Evidence[];
  localOnly: Set<number>;
};

const HISTORY_LIMIT = 8;
const FLUSH_MS = 90;

const blankMessage = (key: string, role: 'user' | 'assistant'): UiMessage => ({
  key,
  role,
  content: '',
  state: 'complete',
  model: null,
  destination: null,
  restricted: false,
  evidence: [],
  retrieved: [],
});

const fromRow = (row: MessageRow): UiMessage => ({ ...row, key: `m${row.id}`, dbId: row.id });

export function useChatSession() {
  const params = useLocalSearchParams<{ id?: string; mode?: string }>();
  const router = useRouter();
  const { state: workspaceState } = useWorkspace();
  const workspaceStatus = workspaceState.status;
  const workspaceMode = workspaceState.status === 'ready' ? workspaceState.mode : 'sealed';
  const vaultId = workspaceState.status === 'ready' ? workspaceState.vaultId : '';
  const defaultGenerationModel = workspaceState.status === 'ready' ? workspaceState.generationModel : undefined;
  const chatIdParam = params.id ?? 'temp';
  const temporary = chatIdParam.startsWith('temp');
  const routeMode = (params.mode === 'documents' || params.mode === 'mixed' ? params.mode : 'general') as ChatMode;

  const [chat, setChat] = useState<{ id: number; title: string; mode: ChatMode; pinned: boolean } | null | undefined>(temporary ? { id: 0, title: 'Temporary chat', mode: routeMode, pinned: false } : undefined);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [destination, setDestination] = useState<Destination>('local');
  const [consent, setConsent] = useState<Consent | null>(null);
  const [scopeCount, setScopeCount] = useState(0);
  const [providerLabel, setProviderLabel] = useState<string | null>(null);
  const [chatGranted, setChatGranted] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [generationEntry, setGenerationEntry] = useState<(EngineModel & { template: 'chatml' | 'llama3' }) | null>(null);
  const [generationOptions, setGenerationOptions] = useState<{ id: string; name: string }[]>([]);
  const [persona, setPersona] = useState<{ id: number; name: string; body: string; restricted: boolean } | null>(null);
  const [personaOptions, setPersonaOptions] = useState<{ id: number; name: string }[]>([]);
  const [memoryCount, setMemoryCount] = useState(0);
  const personaRef = useRef<ClassifiedText | undefined>(undefined);
  const memoryRef = useRef<ClassifiedText[]>([]);
  personaRef.current = persona ? { body: persona.body, restricted: persona.restricted } : undefined;

  const generationSettings = useRef<GenerationSettings>({ ...DEFAULT_GENERATION });
  const streamingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const pendingRef = useRef('');
  const contentRef = useRef('');
  const activeKeyRef = useRef<string | null>(null);
  const flushRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const messagesRef = useRef<UiMessage[]>([]);
  messagesRef.current = messages;
  const writesRef = useRef<Promise<void>>(Promise.resolve());
  const persistedRef = useRef(new Map<string, number>());
  const redoRef = useRef<UiMessage[][]>([]);
  const loadEpochRef = useRef(0);
  const trackWrite = useCallback(<T,>(task: Promise<T>): Promise<T> => {
    const run = writesRef.current.then(() => task, () => task);
    writesRef.current = run.then(() => undefined, () => undefined);
    return run;
  }, []);
  const modeRef = useRef<ChatMode>(routeMode);
  modeRef.current = chat && chat.id !== 0 ? chat.mode : routeMode;

  useEffect(() => {
    let active = true;
    (async () => {
      let chatModelId: string | null | undefined;
      if (!temporary && /^\d+$/.test(chatIdParam)) {
        const id = Number(chatIdParam);
        const row = await workspace.chats.get(id).catch(() => null);
        if (active) setChat(row ? { id, title: row.title, mode: row.mode, pinned: row.pinned } : null);
        if (row) {
          chatModelId = row.modelId;
          const count = await workspace.chats.scopeSummary(id).catch(() => 0);
          if (active) setScopeCount(count);
          if (row.personaId) {
            const saved = await workspace.personas.get(row.personaId).catch(() => undefined);
            if (active) setPersona(saved ? { id: saved.id, name: saved.name, body: saved.body, restricted: saved.restricted } : null);
          } else if (active) {
            setPersona(null);
          }
        }
      } else if (!temporary) {
        if (active) setChat(null);
      }
      const savedPersonas = await workspace.personas.list().catch(() => []);
      if (active) setPersonaOptions(savedPersonas.map((item) => ({ id: item.id, name: item.name })));
      const savedMemories = await workspace.memories.list().catch(() => []);
      if (active) { memoryRef.current = savedMemories.map(({ body, restricted }) => ({ body, restricted })); setMemoryCount(savedMemories.length); }
      if (workspaceStatus === 'ready' && workspaceMode !== 'sealed') {
        const provider = await workspace.providers.get().catch(() => undefined);
        if (active && provider) setProviderLabel(provider.label);
      }
      const installed = await workspace.models.list().catch(() => []);
      const chosen = chooseGenerationModel(
        installed,
        chatModelId,
        defaultGenerationModel,
      );
      const chosenCatalog = chosen ? catalogEntry(chosen.id) : undefined;
      if (active && chosen && chosenCatalog) {
        setGenerationEntry({ id: chosen.id, path: chosen.path, context: chosenCatalog.context, template: chosenCatalog.template });
      }
      if (active) {
        setGenerationOptions(installed
          .filter((row) => row.purpose === 'generation')
          .map((row) => ({ id: row.id, name: catalogEntry(row.id)?.name ?? row.id })));
      }
    })();
    return () => { active = false; };
  }, [chatIdParam, temporary, workspaceStatus, workspaceMode, defaultGenerationModel]);

  useEffect(() => () => {
    abortRef.current?.abort();
    if (flushRef.current) clearInterval(flushRef.current);
  }, []);

  const grantKey = useCallback(() => {
    if (temporary || !chat || chat.id === 0) return null;
    return chatConsentKey(vaultId, chat.id);
  }, [chat, temporary, vaultId]);

  const refreshChatGrant = useCallback(async (provider?: ProviderIdentity) => {
    const key = grantKey();
    if (!key) { setChatGranted(false); return; }
    if (workspaceMode === 'sealed') {
      revokeChatConsent(key);
      setChatGranted(false);
      return;
    }
    if (!provider || currentMode() !== provider.kind) { setChatGranted(false); return; }
    const apiKey = (await getItemAsync(provider.apiKeyRef)) ?? '';
    setChatGranted(hasChatConsent(key, {
      endpoint: providerEndpoint(provider.baseUrl, provider.format),
      signature: providerSignature({ ...provider, apiKey }),
      mode: provider.kind,
    }));
  }, [grantKey, workspaceMode]);

  useFocusEffect(useCallback(() => {
    if (workspaceMode === 'sealed') {
      void refreshChatGrant();
      return;
    }
    let active = true;
    void workspace.providers.get().then((provider) => {
      if (!active) return;
      setProviderLabel(provider?.label ?? null);
      void refreshChatGrant(provider);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [refreshChatGrant, workspaceMode]));

  const patchMessage = useCallback((key: string, patch: Partial<UiMessage>) => {
    setMessages((current) => current.map((message) => (message.key === key ? { ...message, ...patch } : message)));
  }, []);

  const appendMessage = useCallback((message: UiMessage) => {
    setMessages((current) => [...current, message]);
    return message;
  }, []);

  const beginStream = useCallback((key: string) => {
    activeKeyRef.current = key;
    contentRef.current = '';
    pendingRef.current = '';
    if (flushRef.current) clearInterval(flushRef.current);
    flushRef.current = setInterval(() => {
      if (!pendingRef.current) return;
      const chunk = pendingRef.current;
      pendingRef.current = '';
      contentRef.current += chunk;
      setMessages((current) => current.map((message) => (
        message.key === key ? { ...message, content: message.content + chunk } : message)));
    }, FLUSH_MS);
  }, []);

  const endStream = useCallback(() => {
    if (flushRef.current) {
      clearInterval(flushRef.current);
      flushRef.current = null;
    }
    if (pendingRef.current) {
      contentRef.current += pendingRef.current;
      pendingRef.current = '';
    }
    const key = activeKeyRef.current;
    if (key && contentRef.current) {
      const tail = contentRef.current;
      setMessages((current) => current.map((message) => (
        message.key === key ? { ...message, content: message.content.length > tail.length ? message.content : tail } : message)));
    }
    activeKeyRef.current = null;
  }, []);

  const history = useCallback((): HistoryTurn[] => selectHistory(messagesRef.current, HISTORY_LIMIT), []);

  const clearRedo = useCallback(() => {
    redoRef.current = [];
    setCanRedo(false);
  }, []);

  const persistUser = useCallback((message: UiMessage, title?: string): Promise<void> => {
    if (temporary || !chat || chat.id === 0) return Promise.resolve();
    return trackWrite((async () => {
      const id = await workspace.messages.add(chat.id, {
        role: message.role,
        content: message.content,
        state: message.state,
        model: message.model,
        destination: message.destination,
        restricted: message.restricted,
        evidence: message.evidence,
        retrieved: message.retrieved,
        createdAt: Date.now(),
      }).catch(() => null);
      if (id) {
        persistedRef.current.set(message.key, id);
        patchMessage(message.key, { dbId: id });
        await workspace.chats.touch(chat.id, title).catch(() => undefined);
        if (title) {
          const nextTitle = title;
          setChat((current) => (current && current.id === chat.id ? { ...current, title: nextTitle } : current));
        }
      }
    })());
  }, [chat, patchMessage, temporary, trackWrite]);

  const persistFinal = useCallback((key: string, values: {
    role: 'assistant';
    content: string;
    state: MessageRow['state'];
    model: string | null;
    destination: string | null;
    restricted: boolean;
    evidence: Evidence[];
    retrieved: Evidence[];
  }): Promise<void> => {
    if (temporary || !chat || chat.id === 0) return Promise.resolve();
    return trackWrite((async () => {
      const id = await workspace.messages.add(chat.id, { ...values, createdAt: Date.now() }).catch(() => null);
      if (id) {
        persistedRef.current.set(key, id);
        patchMessage(key, { dbId: id });
      }
      await workspace.chats.touch(chat.id).catch(() => undefined);
    })());
  }, [chat, patchMessage, temporary, trackWrite]);

  const dispatchProvider = useCallback(async (pending: Consent, options?: { allowChat?: boolean }) => {
    beginHeavyWork();
    setConsent(null);
    streamingRef.current = true;
    setStreaming(true);
    const assistantKey = pending.assistantKey;
    let controller: AbortController | null = null;
    try {
      const provider = await workspace.providers.get();
      if (!provider) throw new Error('No provider is configured.');
      const apiKey = await getItemAsync(provider.apiKeyRef);
      if (apiKey === null) throw new Error('The provider API key is missing. Re-enter it in Settings.');
      if (providerSignature({ ...provider, apiKey }) !== pending.signature) {
        throw new Error('The provider settings changed. Review and approve this request again.');
      }
      const current = currentMode();
      if (current === 'sealed' || current !== pending.mode || current !== provider.kind) {
        throw new Error('The privacy mode changed. Review and approve this request again.');
      }
      const digest = await payloadDigest(pending.body);
      if (options?.allowChat) {
        const key = grantKey();
        if (key) {
          grantChatConsent(key, { endpoint: pending.endpoint, signature: pending.signature, mode: pending.mode });
          setChatGranted(true);
        }
      }
      approve({
        destination: pending.endpoint,
        digest,
        mode: pending.mode,
        providerKind: provider.kind,
        configSignature: pending.signature,
      });
      controller = new AbortController();
      abortRef.current = controller;
      patchMessage(assistantKey, { content: '', state: 'complete', destination: pending.endpoint, model: pending.providerModel });
      beginStream(assistantKey);
      let content = '';
      try {
        content = await streamProviderChat({
          endpoint: pending.endpoint,
          format: pending.format,
          apiKey,
          body: pending.body,
          signal: controller.signal,
          mode: pending.mode,
          providerKind: provider.kind,
          configSignature: pending.signature,
          onToken: (token) => { pendingRef.current += token; },
          meta: { providerLabel: pending.providerLabel, model: pending.providerModel },
        });
      } catch (error) {
        if (!(error instanceof Error && error.name === 'AbortError')) {
          const message = error instanceof ProviderError ? error.message : 'The provider request failed.';
          patchMessage(assistantKey, { state: 'failed', content: message });
          await persistFinal(assistantKey, { role: 'assistant', content: message, state: 'failed', model: pending.providerModel, destination: pending.endpoint, restricted: false, evidence: [], retrieved: [] });
          return;
        }
      }
      const streamed = contentRef.current.length > content.length ? contentRef.current : content;
      const sentEvidence = pending.evidence
        .filter((entry) => !pending.localOnly.has(entry.documentId))
        .map((entry, index) => ({ ...entry, id: `S${index + 1}` }));
      const cited = applyCitations(streamed, sentEvidence, pending.localOnly);
      const restricted = answerRestriction(sentEvidence, pending.localOnly, cited);
      const state: MessageRow['state'] = controller.signal.aborted ? 'stopped' : 'complete';
      patchMessage(assistantKey, {
        content: cited.content,
        state,
        model: pending.providerModel,
        destination: pending.endpoint,
        restricted,
        evidence: cited.used,
        retrieved: sentEvidence,
        unverified: cited.unverified,
      });
      await persistFinal(assistantKey, { role: 'assistant', content: cited.content, state, model: pending.providerModel, destination: pending.endpoint, restricted, evidence: cited.used, retrieved: sentEvidence });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The provider request failed.';
      patchMessage(assistantKey, { content: message, state: 'failed' });
      await persistFinal(assistantKey, { role: 'assistant', content: message, state: 'failed', model: null, destination: null, restricted: false, evidence: [], retrieved: [] });
    } finally {
      endStream();
      streamingRef.current = false;
      setStreaming(false);
      if (abortRef.current === controller) abortRef.current = null;
      endHeavyWork();
    }
  }, [beginStream, endStream, grantKey, patchMessage, persistFinal]);

  const runLocal = useCallback(async (input: { question: string; prior: HistoryTurn[]; plan: Awaited<ReturnType<typeof prepareGeneration>>; assistantKey: string; signal: AbortSignal }) => {
    const entry = generationEntry;
    if (!entry) {
      patchMessage(input.assistantKey, {
        content: 'Install a generation model in Models to chat locally.',
        state: 'failed',
        destination: 'local',
      });
      return;
    }
    patchMessage(input.assistantKey, { destination: 'local', model: entry.id });
    if (input.signal.aborted) {
      patchMessage(input.assistantKey, { content: 'Stopped.', state: 'stopped' });
      return;
    }
    const restrictedInputs = Boolean(personaRef.current?.restricted)
      || memoryRef.current.some((fact) => fact.restricted)
      || historyHasRestricted(input.prior);
    try {
      await llmEngine.withGenerationLease(entry, async (lease) => {
        if (input.signal.aborted) {
          patchMessage(input.assistantKey, { content: 'Stopped.', state: 'stopped' });
          return;
        }
        const budget = contextCharBudget(entry.context, generationSettings.current.maxTokens);
        let spec;
        let evidence;
        try {
          ({ spec, evidence } = await fitPromptToTokens({
            history: fitHistory(input.prior, Math.floor(budget * 0.35)),
            evidence: fitEvidence(input.plan.evidence, Math.floor(budget * 0.6)),
            build: (history, evidence) => buildPrompt(entry.template, {
              mode: modeRef.current,
              history,
              question: input.question,
              evidence,
              system: personaRef.current?.body,
              memory: memoryRef.current.map((fact) => fact.body),
            }),
            count: (prompt) => lease.countTokens(prompt),
            maxTokens: Math.max(256, entry.context - generationSettings.current.maxTokens - 64),
          }));
        } catch (error) {
          if (input.signal.aborted) {
            patchMessage(input.assistantKey, { content: 'Stopped.', state: 'stopped' });
            return;
          }
          patchMessage(input.assistantKey, {
            content: error instanceof Error ? error.message : 'The prompt did not fit the model context.',
            state: 'failed',
          });
          return;
        }
        beginStream(input.assistantKey);
        try {
          const text = await lease.generate({
            prompt: spec.prompt,
            stops: spec.stops,
            maxTokens: generationSettings.current.maxTokens,
            temperature: generationSettings.current.temperature,
            topP: generationSettings.current.topP,
            signal: input.signal,
            onToken: (token) => { pendingRef.current += token; },
          });
          const streamed = contentRef.current.length > text.length ? contentRef.current : text;
          const cited = applyCitations(streamed, evidence, input.plan.localOnly);
          const restricted = answerRestriction(evidence, input.plan.localOnly, cited, restrictedInputs);
          const state: MessageRow['state'] = input.signal.aborted ? 'stopped' : 'complete';
          patchMessage(input.assistantKey, {
            content: cited.content,
            state,
            model: entry.id,
            destination: 'local',
            restricted,
            evidence: cited.used,
            retrieved: evidence,
            unverified: cited.unverified,
          });
          await persistFinal(input.assistantKey, { role: 'assistant', content: cited.content, state, model: entry.id, destination: 'local', restricted, evidence: cited.used, retrieved: evidence });
        } catch (error) {
          if (input.signal.aborted) {
            const partial = contentRef.current.trim();
            const content = partial || 'Stopped.';
            const restricted = restrictedInputs || evidence.some((item) => input.plan.localOnly.has(item.documentId));
            patchMessage(input.assistantKey, { state: 'stopped', content, restricted, retrieved: evidence });
            await persistFinal(input.assistantKey, { role: 'assistant', content, state: 'stopped', model: entry.id, destination: 'local', restricted, evidence: [], retrieved: evidence });
          } else {
            patchMessage(input.assistantKey, {
              state: 'failed',
              content: error instanceof Error && error.message ? error.message : 'Generation failed.',
            });
            await persistFinal(input.assistantKey, { role: 'assistant', content: error instanceof Error ? error.message : 'Generation failed.', state: 'failed', model: entry.id, destination: 'local', restricted: false, evidence: [], retrieved: [] });
          }
        } finally {
          endStream();
        }
      }, input.signal);
    } catch (error) {
      if (input.signal.aborted) {
        patchMessage(input.assistantKey, { content: 'Stopped.', state: 'stopped' });
      } else {
        patchMessage(input.assistantKey, {
          content: error instanceof Error ? error.message : 'The model could not be loaded.',
          state: 'failed',
        });
      }
    }
  }, [beginStream, endStream, generationEntry, patchMessage, persistFinal]);

  const send = useCallback(async (text: string, options?: { regenerate?: boolean; prior?: UiMessage[] }) => {
    if (streamingRef.current || !text.trim()) return;
    clearRedo();
    beginHeavyWork();
    streamingRef.current = true;
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    const untrack = trackAbortable(controller);
    revokeApproval();
    generationSettings.current = await loadGenerationSettings().catch(() => generationSettings.current);
    const savedMemories = await workspace.memories.list().catch(() => []);
    memoryRef.current = savedMemories.map(({ body, restricted }) => ({ body, restricted }));
    setMemoryCount(savedMemories.length);
    const trimmed = text.trim();
    const prior = options?.prior ? selectHistory(options.prior, HISTORY_LIMIT) : history();
    if (!options?.regenerate) {
      const userMessage = appendMessage({ ...blankMessage(`u${Date.now()}`, 'user'), content: trimmed });
      const autoTitle = chat && chat.id > 0 && !temporary && ['New chat', 'Document chat', 'Mixed chat'].includes(chat.title);
      await persistUser(userMessage, autoTitle ? trimmed.slice(0, 48) : undefined);
    }
    const assistantKey = `a${Date.now()}`;
    appendMessage(blankMessage(assistantKey, 'assistant'));
    try {
      const documentIds = await resolveScopeIds(chat, temporary);
      if (controller.signal.aborted) throw new Error('Stopped.');
      const retrievalQuestion = resolveQuery(trimmed, prior);
      const plan = await prepareGeneration({ mode: modeRef.current, question: retrievalQuestion, documentIds, signal: controller.signal });
      if (controller.signal.aborted) throw new Error('Stopped.');
      if (plan.abstain) {
        patchMessage(assistantKey, { content: abstainMessage, state: 'complete', destination: 'local' });
        await persistFinal(assistantKey, { role: 'assistant', content: abstainMessage, state: 'complete', model: null, destination: 'local', restricted: false, evidence: [], retrieved: [] });
        return;
      }
      const wantsProvider = PROVIDER_REQUESTS_ENABLED && destination === 'provider' && !isSealed();
      if (wantsProvider) {
        const provider = await workspace.providers.get();
        if (!provider) throw new Error('No provider is configured.');
        const apiKey = await getItemAsync(provider.apiKeyRef);
        if (apiKey === null) throw new Error('The provider API key is missing. Re-enter it in Settings.');
        const mode = currentMode();
        if (mode === 'sealed') throw new Error('Switch to Open or Home mode to use a provider.');
        if (mode !== provider.kind) throw new Error(`This ${provider.kind} provider is not available in ${mode} mode.`);
        const signature = providerSignature({ ...provider, apiKey });
        const request = prepareRemote({
          endpoint: provider.baseUrl,
          format: provider.format,
          model: provider.model,
          mode: modeRef.current,
          question: trimmed,
          history: prior,
          evidence: plan.evidence,
          localOnly: plan.localOnly,
          system: permittedText(personaRef.current),
          memory: permittedFacts(memoryRef.current),
          maxTokens: generationSettings.current.maxTokens,
          temperature: generationSettings.current.temperature,
          topP: generationSettings.current.topP,
        });
        if (!request.ok) {
          patchMessage(assistantKey, { content: request.reason, state: 'failed' });
          await persistFinal(assistantKey, { role: 'assistant', content: request.reason, state: 'failed', model: provider.model, destination: provider.baseUrl, restricted: false, evidence: [], retrieved: [] });
          return;
        }
        const pending: Consent = {
          assistantKey,
          endpoint: request.endpoint,
          body: request.body,
          provider,
          signature,
          format: provider.format,
          mode,
          providerLabel: provider.label,
          providerModel: provider.model,
          evidence: plan.evidence,
          localOnly: plan.localOnly,
        };
        const key = grantKey();
        if (key && hasChatConsent(key, { endpoint: request.endpoint, signature, mode })) {
          setChatGranted(true);
          await dispatchProvider(pending, { allowChat: false });
          return;
        }
        setChatGranted(false);
        patchMessage(assistantKey, { content: 'Waiting for your approval before anything is sent.', state: 'stopped', destination: request.endpoint, model: provider.model });
        setConsent(pending);
        return;
      }
      await runLocal({ question: trimmed, prior, plan, assistantKey, signal: controller.signal });
    } catch (error) {
      if (controller.signal.aborted) {
        patchMessage(assistantKey, { content: 'Stopped.', state: 'stopped' });
        void persistFinal(assistantKey, { role: 'assistant', content: 'Stopped.', state: 'stopped', model: null, destination: 'local', restricted: false, evidence: [], retrieved: [] });
      } else {
        patchMessage(assistantKey, {
          content: error instanceof Error ? error.message : 'The message could not be sent.',
          state: 'failed',
        });
      }
    } finally {
      untrack();
      if (abortRef.current === controller) abortRef.current = null;
      streamingRef.current = false;
      setStreaming(false);
      endHeavyWork();
    }
  }, [appendMessage, chat, clearRedo, destination, dispatchProvider, grantKey, history, patchMessage, persistFinal, persistUser, runLocal, temporary]);

  const approveSend = useCallback(async (allowChat = false) => {
    const pending = consent;
    if (!pending) return;
    await dispatchProvider(pending, { allowChat });
  }, [consent, dispatchProvider]);

  const keepOffline = useCallback(async () => {
    const pending = consent;
    setConsent(null);
    revokeApproval();
    clearRedo();
    const content = 'Kept offline. Nothing was sent to any provider.';
    const key = pending?.assistantKey ?? `a${Date.now()}`;
    if (pending && messagesRef.current.some((message) => message.key === key)) {
      patchMessage(key, { content, state: 'stopped', destination: 'local', model: null });
    } else {
      appendMessage({ ...blankMessage(key, 'assistant'), content, state: 'stopped', destination: 'local' });
    }
    beginHeavyWork();
    try {
      await persistFinal(key, { role: 'assistant', content, state: 'stopped', model: null, destination: 'local', restricted: false, evidence: [], retrieved: [] });
    } finally {
      endHeavyWork();
    }
  }, [appendMessage, clearRedo, consent, patchMessage, persistFinal]);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const revokeChatRemote = useCallback(() => {
    const key = grantKey();
    if (key) revokeChatConsent(key);
    setChatGranted(false);
  }, [grantKey]);

  const undoLastTurn = useCallback(async (): Promise<string | null> => {
    if (streamingRef.current || consent) return null;
    beginHeavyWork();
    try {
      await writesRef.current;
      const current = hydrateTurnIds(messagesRef.current, persistedRef.current);
      const plan = undoPlan(current);
      if (!plan) return null;
      const ids = plan.removed
        .map((message) => message.dbId)
        .filter((id): id is number => typeof id === 'number');
      if (!temporary && chat && chat.id !== 0 && ids.length > 0) {
        await workspace.messages.deleteFrom(chat.id, Math.min(...ids));
      }
      for (const message of plan.removed) persistedRef.current.delete(message.key);
      redoRef.current.push(plan.removed.map((message) => ({ ...message })));
      setCanRedo(true);
      const remaining = current.slice(0, plan.lastUserIndex);
      messagesRef.current = remaining;
      setMessages(remaining);
      return plan.text;
    } finally {
      endHeavyWork();
    }
  }, [chat, consent, temporary]);

  const redoLastTurn = useCallback(async (): Promise<boolean> => {
    if (streamingRef.current || consent) return false;
    const batch = redoRef.current[redoRef.current.length - 1];
    if (!batch) return false;
    beginHeavyWork();
    try {
      await writesRef.current;
      let restored: UiMessage[];
      if (!temporary && chat && chat.id !== 0) {
        const ids = await workspace.messages.addMany(chat.id, batch.map((message) => ({
          role: message.role,
          content: message.content,
          state: message.state,
          model: message.model,
          destination: message.destination,
          restricted: message.restricted,
          evidence: message.evidence,
          retrieved: message.retrieved,
          createdAt: Date.now(),
        })));
        restored = batch.map((message, index) => {
          const id = ids[index];
          if (id === undefined) throw new Error('Could not restore the turn.');
          const key = `m${id}`;
          persistedRef.current.set(key, id);
          return { ...message, key, dbId: id };
        });
      } else {
        restored = batch.map((message) => ({ ...message }));
      }
      redoRef.current.pop();
      setCanRedo(redoRef.current.length > 0);
      const next = [...messagesRef.current, ...restored];
      messagesRef.current = next;
      setMessages(next);
      return true;
    } catch {
      if (!temporary && chat && chat.id !== 0) {
        const rows = await workspace.chats.messages(chat.id).catch(() => []);
        const hydrated = rows.map(fromRow);
        messagesRef.current = hydrated;
        setMessages(hydrated);
      }
      return false;
    } finally {
      endHeavyWork();
    }
  }, [chat, consent, temporary]);

  const regenerate = useCallback(async () => {
    if (streamingRef.current) return;
    beginHeavyWork();
    try {
      await writesRef.current;
      const current = hydrateTurnIds(messagesRef.current, persistedRef.current);
      const plan = regeneratePlan(current);
      if (!plan) return;
      const trimmed = current.slice(0, plan.lastUserIndex + 1);
      if (!temporary && plan.tailIds.length > 0) {
        await workspace.messages.deleteFrom(chat?.id ?? 0, Math.min(...plan.tailIds)).catch(() => undefined);
      } else if (!temporary && plan.lastUser.dbId) {
        await workspace.messages.deleteFrom(chat?.id ?? 0, plan.lastUser.dbId + 1).catch(() => undefined);
      }
      messagesRef.current = trimmed;
      setMessages(trimmed);
      await send(plan.lastUser.content, { regenerate: true, prior: plan.prior });
    } finally {
      endHeavyWork();
    }
  }, [chat, send, temporary]);

  const editMessage = useCallback(async (messageKey: string, newText: string) => {
    if (streamingRef.current) return;
    beginHeavyWork();
    try {
      await writesRef.current;
      const current = hydrateTurnIds(messagesRef.current, persistedRef.current);
      const index = current.findIndex((message) => message.key === messageKey);
      const target = index >= 0 ? current[index] : undefined;
      if (!target) return;
      if (!temporary && target.dbId) await workspace.messages.deleteFrom(chat?.id ?? 0, target.dbId).catch(() => undefined);
      const trimmed = current.slice(0, index);
      messagesRef.current = trimmed;
      setMessages(trimmed);
      await send(newText.trim(), { prior: trimmed });
    } finally {
      endHeavyWork();
    }
  }, [chat, send, temporary]);

  const deleteChat = useCallback(async () => {
    await writesRef.current;
    clearRedo();
    if (!temporary && chat && chat.id !== 0) {
      const key = grantKey();
      if (key) revokeChatConsent(key);
      setChatGranted(false);
      await workspace.chats.delete(chat.id).catch(() => undefined);
    }
    if (router.canGoBack()) router.back();
    else router.replace('/chats');
  }, [chat, clearRedo, grantKey, router, temporary]);

  const renameChat = useCallback(async (title: string) => {
    const trimmed = title.trim().slice(0, 80);
    if (!trimmed || temporary || !chat || chat.id === 0) return false;
    try {
      await workspace.chats.touch(chat.id, trimmed);
      setChat({ ...chat, title: trimmed });
      return true;
    } catch {
      return false;
    }
  }, [chat, temporary]);

  const setPinned = useCallback(async (pinned: boolean) => {
    if (temporary || !chat || chat.id === 0) return false;
    try {
      await workspace.chats.setPinned(chat.id, pinned);
      setChat({ ...chat, pinned });
      return true;
    } catch {
      return false;
    }
  }, [chat, temporary]);

  const archiveChat = useCallback(async () => {
    if (temporary || !chat || chat.id === 0) return false;
    try {
      await workspace.chats.setArchived(chat.id, true);
      if (router.canGoBack()) router.back();
      else router.replace('/chats');
      return true;
    } catch {
      return false;
    }
  }, [chat, router, temporary]);

  const chooseGeneration = useCallback(async (modelId: string) => {
    const installed = await workspace.models.list().catch(() => []);
    const chosen = installed.find((row) => row.id === modelId && row.purpose === 'generation');
    const entry = chosen ? catalogEntry(chosen.id) : undefined;
    await llmEngine.unloadGeneration().catch(() => undefined);
    setGenerationEntry(chosen && entry ? { id: chosen.id, path: chosen.path, context: entry.context, template: entry.template } : null);
    if (!temporary && chat && chat.id !== 0) await workspace.chats.setModel(chat.id, modelId).catch(() => undefined);
  }, [chat, temporary]);

  const branchFrom = useCallback(async (message: UiMessage) => {
    if (temporary || !chat || chat.id === 0 || message.dbId === undefined) return false;
    try {
      const branchId = await workspace.chats.branch(chat.id, message.dbId, `${chat.title} · branch`);
      if (!branchId) return false;
      router.push(`/chat/${branchId}?mode=${chat.mode}`);
      return true;
    } catch {
      return false;
    }
  }, [chat, router, temporary]);

  const saveAnswerAsNote = useCallback(async (message: UiMessage) => {
    const content = message.content.trim();
    if (message.role !== 'assistant' || !content) return false;
    const title = `Answer · ${(chat?.title ?? 'Chat').slice(0, 56)}`;
    try {
      await workspace.notes.create(title, content, undefined, message.restricted);
      return true;
    } catch {
      return false;
    }
  }, [chat]);

  const choosePersona = useCallback(async (personaId: number | null) => {
    if (!temporary && chat && chat.id !== 0) await workspace.chats.setPersona(chat.id, personaId).catch(() => undefined);
    if (personaId === null) { setPersona(null); return; }
    const saved = await workspace.personas.get(personaId).catch(() => undefined);
    setPersona(saved ? { id: saved.id, name: saved.name, body: saved.body, restricted: saved.restricted } : null);
  }, [chat, temporary]);

  const setScope = useCallback(async (documentIds: number[], collectionIds: number[]) => {
    if (temporary || !chat || chat.id === 0) return false;
    try {
      await workspace.chats.setScope(chat.id, documentIds, collectionIds);
      setScopeCount(await workspace.chats.scopeSummary(chat.id).catch(() => 0));
      return true;
    } catch {
      return false;
    }
  }, [chat, temporary]);

  const activeChatId = chat?.id ?? 0;

  useEffect(() => {
    if (temporary || activeChatId === 0) return;
    clearRedo();
    let active = true;
    const epoch = ++loadEpochRef.current;
    void workspace.chats.messages(activeChatId).then((rows) => {
      if (active && epoch === loadEpochRef.current) {
        setMessages((current) => mergeLoadedMessages(rows.map(fromRow), current));
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [activeChatId, clearRedo, temporary]);

  return {
    temporary,
    mode: modeRef.current,
    chat,
    messages,
    streaming,
    destination,
    setDestination,
    consent,
    approveSend,
    keepOffline,
    chatGranted,
    revokeChatRemote,
    canUndo: !streaming && !consent && messages.some((message) => message.role === 'user'),
    canRedo: !streaming && !consent && canRedo,
    undoLastTurn,
    redoLastTurn,
    send,
    stop,
    regenerate,
    editMessage,
    deleteChat,
    renameChat,
    setPinned,
    archiveChat,
    setScope,
    scopeCount,
    providerLabel,
    generationEntry,
    generationOptions,
    activeGeneration: generationEntry?.id,
    chooseGeneration,
    persona,
    personaOptions,
    choosePersona,
    memoryCount,
    saveAnswerAsNote,
    branchFrom,
    sealed: isSealed(),
  };
}

async function resolveScopeIds(chat: { id: number } | null | undefined, temporary: boolean): Promise<number[]> {
  if (temporary || !chat || chat.id === 0) return [];
  return workspace.chats.scopeDocumentIds(chat.id).catch(() => []);
}
