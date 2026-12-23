import { createContext, useContext, useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { workspace, type VaultMeta } from '@/database/workspace';
import { textSizeOptions, themeOptions, type TextSize, type ThemeChoice } from '@/theme';
import { reconcileModels } from '@/features/models/reconcile';
import { reconcileChunkVersions } from '@/rag/indexer';
import { releaseAllEngines } from '@/engines/llm';
import { heavyWorkActive } from '@/resources/activity';
import { clearChatConsents } from '@/privacy/chat-consent';
import { revokeApproval } from '@/privacy/gateway';
import { VAULT_CREATION_FROZEN, VAULT_DELETION_FROZEN, VAULT_SWITCHING_FROZEN } from '@/pilot';
import { DEFAULT_WORKSPACE_ICON, DEFAULT_WORKSPACE_NAME } from './identity';
import type { ExecutionMode } from './mode';

export type { ExecutionMode } from './mode';

type Ready = {
  onboarded: boolean;
  theme: ThemeChoice;
  textSize: TextSize;
  mode: ExecutionMode;
  reduceMotion: boolean;
  generationModel?: string;
  workspaceName: string;
  workspaceIcon: string;
  vaultId: string;
  vaults: VaultMeta[];
};
type State = { status: 'loading' } | { status: 'error'; message: string } | ({ status: 'ready' } & Ready);
type WorkspaceState = {
  state: State;
  load: () => Promise<void>;
  finishOnboarding: () => Promise<void>;
  changeTheme: (choice: ThemeChoice) => Promise<void>;
  changeTextSize: (size: TextSize) => Promise<void>;
  changeMode: (mode: ExecutionMode) => Promise<void>;
  changeReduceMotion: (enabled: boolean) => Promise<void>;
  changeWorkspaceIdentity: (name: string, icon: string) => Promise<void>;
  setGenerationModel: (modelId: string | undefined) => Promise<void>;
  switchVault: (id: string) => Promise<void>;
  createVault: (name: string, icon: string, mode: ExecutionMode) => Promise<string>;
  deleteVault: (id: string) => Promise<void>;
};

const Context = createContext<WorkspaceState | null>(null);

const MODES: ExecutionMode[] = ['sealed', 'cloud', 'home'];

export function WorkspaceProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const active = await workspace.vaults.active();
      const preferences = await workspace.preferences();
      await reconcileModels().catch(() => undefined);
      const theme = themeOptions.find(({ value }) => value === preferences.get('theme'))?.value ?? 'system';
      const textSize = textSizeOptions.find(({ value }) => value === preferences.get('textSize'))?.value ?? 'regular';
      const rawMode = preferences.get('mode');
      const mode = MODES.find((value) => value === rawMode) ?? 'sealed';
      const generationModel = preferences.get('generationModel') ?? undefined;
      const reduceMotion = preferences.get('reduceMotion') === 'yes';
      const legacyName = preferences.get('workspaceName')?.trim();
      const legacyIcon = preferences.get('workspaceIcon');
      if ((legacyName && legacyName !== active.name) || (legacyIcon && legacyIcon !== active.icon)) {
        await workspace.vaults.rename(active.id, legacyName || active.name, legacyIcon || active.icon).catch(() => undefined);
      }
      const meta = await workspace.vaults.active();
      const vaults = await workspace.vaults.list();
      setState({
        status: 'ready',
        theme,
        textSize,
        mode,
        reduceMotion,
        generationModel,
        workspaceName: meta.name,
        workspaceIcon: meta.icon,
        vaultId: meta.id,
        vaults,
        onboarded: preferences.get('onboarded') === 'yes',
      });
      void reconcileChunkVersions().catch(() => undefined);
    } catch (error) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Could not open encrypted storage.' });
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const save = useCallback((patch: Partial<Ready>) => {
    setState((current) => current.status === 'ready' ? { ...current, ...patch } : current);
  }, []);

  async function finishOnboarding() {
    await workspace.savePreference('onboarded', 'yes');
    save({ onboarded: true });
  }

  async function changeTheme(theme: ThemeChoice) {
    await workspace.savePreference('theme', theme);
    save({ theme });
  }

  async function changeTextSize(textSize: TextSize) {
    await workspace.savePreference('textSize', textSize);
    save({ textSize });
  }

  async function changeMode(mode: ExecutionMode) {
    await workspace.savePreference('mode', mode);
    clearChatConsents();
    revokeApproval();
    save({ mode });
  }

  async function changeReduceMotion(enabled: boolean) {
    await workspace.savePreference('reduceMotion', enabled ? 'yes' : 'no');
    save({ reduceMotion: enabled });
  }

  async function changeWorkspaceIdentity(name: string, icon: string) {
    if (state.status !== 'ready') return;
    const workspaceName = name.trim() || DEFAULT_WORKSPACE_NAME;
    await workspace.vaults.rename(state.vaultId, workspaceName, icon);
    await workspace.savePreference('workspaceName', workspaceName).catch(() => undefined);
    await workspace.savePreference('workspaceIcon', icon).catch(() => undefined);
    save({
      workspaceName,
      workspaceIcon: icon,
      vaults: state.vaults.map((vault) => (vault.id === state.vaultId ? { ...vault, name: workspaceName, icon } : vault)),
    });
  }

  async function setGenerationModel(modelId: string | undefined) {
    if (modelId) await workspace.savePreference('generationModel', modelId);
    else await workspace.savePreference('generationModel', '');
    save({ generationModel: modelId });
  }

  async function switchVault(id: string) {
    if (state.status !== 'ready' || id === state.vaultId) return;
    if (VAULT_SWITCHING_FROZEN) throw new Error('Workspace switching is disabled in this build.');
    if (heavyWorkActive()) throw new Error('Finish or cancel AI work before switching workspaces.');
    clearChatConsents();
    revokeApproval();
    await releaseAllEngines();
    await workspace.vaults.switch(id);
    await load();
  }

  async function createVault(name: string, icon: string, mode: ExecutionMode) {
    if (state.status !== 'ready') throw new Error('The workspace is still opening.');
    if (VAULT_CREATION_FROZEN) throw new Error('Workspace creation is disabled in this build.');
    if (heavyWorkActive()) throw new Error('Finish or cancel AI work before creating a workspace.');
    clearChatConsents();
    revokeApproval();
    const current = state;
    await releaseAllEngines();
    const meta = await workspace.vaults.create(name, icon);
    await workspace.vaults.switch(meta.id);
    await workspace.savePreference('onboarded', 'yes');
    await workspace.savePreference('mode', mode);
    await workspace.savePreference('theme', current.theme);
    await workspace.savePreference('textSize', current.textSize);
    await workspace.savePreference('reduceMotion', current.reduceMotion ? 'yes' : 'no');
    if (current.generationModel) await workspace.savePreference('generationModel', current.generationModel);
    await reconcileModels().catch(() => undefined);
    setState({
      ...current,
      onboarded: true,
      mode,
      workspaceName: meta.name,
      workspaceIcon: meta.icon,
      vaultId: meta.id,
      vaults: [...current.vaults, meta],
    });
    return meta.id;
  }

  async function deleteVault(id: string) {
    if (VAULT_DELETION_FROZEN) throw new Error('Workspace deletion is disabled in this build.');
    if (heavyWorkActive()) throw new Error('Finish or cancel AI work before deleting a workspace.');
    clearChatConsents();
    revokeApproval();
    await releaseAllEngines();
    await workspace.vaults.remove(id);
    await load();
  }

  return <Context.Provider value={{
    state,
    load,
    finishOnboarding,
    changeTheme,
    changeTextSize,
    changeMode,
    changeReduceMotion,
    changeWorkspaceIdentity,
    setGenerationModel,
    switchVault,
    createVault,
    deleteVault,
  }}>{children}</Context.Provider>;
}

export function useWorkspace() {
  const state = useContext(Context);
  if (!state) throw new Error('Workspace provider is missing.');
  return state;
}
