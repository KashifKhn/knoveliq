import { createContext, useContext, useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { workspace } from '@/database/workspace';
import { textSizeOptions, themeOptions, type TextSize, type ThemeChoice } from '@/theme';

export type ExecutionMode = 'sealed' | 'cloud' | 'home';

type Ready = { onboarded: boolean; theme: ThemeChoice; textSize: TextSize; mode: ExecutionMode; reduceMotion: boolean; generationModel?: string };
type State = { status: 'loading' } | { status: 'error' } | ({ status: 'ready' } & Ready);
type WorkspaceState = {
  state: State;
  load: () => Promise<void>;
  finishOnboarding: () => Promise<void>;
  changeTheme: (choice: ThemeChoice) => Promise<void>;
  changeTextSize: (size: TextSize) => Promise<void>;
  changeMode: (mode: ExecutionMode) => Promise<void>;
  changeReduceMotion: (enabled: boolean) => Promise<void>;
  setGenerationModel: (modelId: string | undefined) => Promise<void>;
};

const Context = createContext<WorkspaceState | null>(null);

const MODES: ExecutionMode[] = ['sealed', 'cloud', 'home'];

export function WorkspaceProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const preferences = await workspace.preferences();
      const theme = themeOptions.find(({ value }) => value === preferences.get('theme'))?.value ?? 'system';
      const textSize = textSizeOptions.find(({ value }) => value === preferences.get('textSize'))?.value ?? 'regular';
      const rawMode = preferences.get('mode');
      const mode = MODES.find((value) => value === rawMode) ?? 'sealed';
      const generationModel = preferences.get('generationModel') ?? undefined;
      const reduceMotion = preferences.get('reduceMotion') === 'yes';
      setState({ status: 'ready', theme, textSize, mode, reduceMotion, generationModel, onboarded: preferences.get('onboarded') === 'yes' });
    } catch {
      setState({ status: 'error' });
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
    save({ mode });
  }

  async function changeReduceMotion(enabled: boolean) {
    await workspace.savePreference('reduceMotion', enabled ? 'yes' : 'no');
    save({ reduceMotion: enabled });
  }

  async function setGenerationModel(modelId: string | undefined) {
    if (modelId) await workspace.savePreference('generationModel', modelId);
    else await workspace.savePreference('generationModel', '');
    save({ generationModel: modelId });
  }

  return <Context.Provider value={{ state, load, finishOnboarding, changeTheme, changeTextSize, changeMode, changeReduceMotion, setGenerationModel }}>{children}</Context.Provider>;
}

export function useWorkspace() {
  const state = useContext(Context);
  if (!state) throw new Error('Workspace provider is missing.');
  return state;
}
