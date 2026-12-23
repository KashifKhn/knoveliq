import { Fraunces_500Medium } from '@expo-google-fonts/fraunces/500Medium';
import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { useFonts } from 'expo-font';
import { useRouter, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { ShareIntentProvider, useShareIntentContext } from 'expo-share-intent';
import { Button, ConfirmDialog, Gem, Heading, Notice, NoticeDialog, Page } from '@/components/atelier';
import { BootSplash } from '@/components/splash';
import { AppErrorBoundary } from '@/components/error-boundary';
import { LockGate } from '@/components/lock-gate';
import { ToastHost } from '@/components/toast';
import { queueSharedFile } from '@/features/library/share';
import { discardStaleCacheFiles } from '@/features/library/original';
import { initializeLocalNotifications, syncScheduledNotificationsFromPreferences } from '@/features/notifications/local';
import { useWorkspace, WorkspaceProvider } from '@/features/workspace/state';
import { effectiveMode } from '@/features/workspace/mode';
import { workspace } from '@/database/workspace';
import { releaseAllEngines } from '@/engines/llm';
import { configureGateway, revokeApproval, setOutboundRecorder } from '@/privacy/gateway';
import { clearChatConsents } from '@/privacy/chat-consent';
import { abortAllJobs } from '@/resources/cancellation';
import { cancelAllDownloads, pauseAllDownloads, restorePausedDownloads } from '@/models/download-manager';
import { AtelierTheme, textScaleFor, useTheme } from '@/theme';
export default function RootLayout() {
  const [loaded, error] = useFonts({ Fraunces_500Medium, JetBrainsMono_400Regular, JetBrainsMono_500Medium, Manrope_400Regular, Manrope_500Medium, Manrope_600SemiBold });
  if (!loaded && !error) return <BootSplash />;
  return <ShareIntentProvider><WorkspaceProvider><Root /></WorkspaceProvider></ShareIntentProvider>;
}

function ShareIntentBridge() {
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntentContext();
  const { state } = useWorkspace();
  const router = useRouter();
  const busy = useRef(false);
  const [notice, setNotice] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    if (!hasShareIntent || busy.current) return;
    if (state.status !== 'ready' || !state.onboarded) return;
    busy.current = true;
    void (async () => {
      try {
        const file = shareIntent.files?.[0];
        if (!file) {
          setNotice({ title: 'Nothing to import', message: 'Share a PDF, TXT or Markdown file to Knoveliq.' });
          return;
        }
        const result = await queueSharedFile({ path: file.path, fileName: file.fileName, mimeType: file.mimeType, size: file.size });
        if (result.error) {
          setNotice({ title: 'Could not review the shared file', message: result.error });
          return;
        }
        router.push('/library');
      } catch (error) {
        setNotice({ title: 'Could not import the shared file', message: error instanceof Error ? error.message : 'Try importing it from the Library instead.' });
      } finally {
        busy.current = false;
        resetShareIntent();
      }
    })();
  }, [hasShareIntent, shareIntent, state, router, resetShareIntent]);

  return <NoticeDialog visible={notice !== null} title={notice?.title ?? ''} message={notice?.message ?? ''} onClose={() => setNotice(null)} />;
}

function Root() {
  const { state } = useWorkspace();
  useEffect(() => {
    configureGateway({ getMode: () => (state.status === 'ready' ? effectiveMode(state.mode) : 'sealed') });
  }, [state]);
  useEffect(() => {
    setOutboundRecorder((record) => {
      void workspace.audit.add({
        destination: record.destination,
        providerLabel: record.providerLabel ?? null,
        model: record.model ?? null,
        digest: record.digest ?? null,
        outcome: record.outcome,
        status: record.status ?? null,
      }).catch(() => undefined);
    });
    return () => setOutboundRecorder(undefined);
  }, []);
  useEffect(() => { discardStaleCacheFiles(); }, []);
  useEffect(() => { void initializeLocalNotifications().catch(() => undefined); }, []);
  useEffect(() => {
    if (state.status === 'ready') void syncScheduledNotificationsFromPreferences().catch(() => undefined);
  }, [state.status]);
  const vaultId = state.status === 'ready' ? state.vaultId : null;
  useEffect(() => {
    if (vaultId) void restorePausedDownloads(vaultId).catch(() => undefined);
  }, [vaultId]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next !== 'active') void pauseAllDownloads().catch(() => undefined);
    });
    return () => subscription.remove();
  }, []);
  const fontScale = state.status === 'ready' ? textScaleFor(state.textSize) : 1;
  const reduceMotion = state.status === 'ready' ? state.reduceMotion : false;
  return <AtelierTheme choice={state.status === 'ready' ? state.theme : 'system'} fontScale={fontScale} reduceMotion={reduceMotion}>
    <AppErrorBoundary><LockGate><Navigation /></LockGate></AppErrorBoundary>
  </AtelierTheme>;
}

function Navigation() {
  const { state, load } = useWorkspace();
  const { colors, dark } = useTheme();
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetError, setResetError] = useState(false);

  function resetWorkspace() {
    setConfirmingReset(true);
  }

  function doReset() {
    setConfirmingReset(false);
    void (async () => {
      setResetError(false);
      abortAllJobs();
      await cancelAllDownloads().catch(() => undefined);
      clearChatConsents();
      revokeApproval();
      await releaseAllEngines().catch(() => undefined);
      try {
        await workspace.wipe();
        await load();
      } catch {
        setResetError(true);
      }
    })();
  }

  return <>
    <StatusBar style={dark ? 'light' : 'dark'} />
    <ShareIntentBridge />
    {state.status === 'ready' ? <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={!state.onboarded}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="onboarding-privacy" />
        <Stack.Screen name="onboarding-offline" />
        <Stack.Screen name="onboarding-knowledge" />
        <Stack.Screen name="onboarding-compatibility" />
        <Stack.Screen name="onboarding-provider" />
        <Stack.Screen name="onboarding-download" />
        <Stack.Screen name="onboarding-import" />
        <Stack.Screen name="onboarding-complete" />
      </Stack.Protected>
      <Stack.Protected guard={state.onboarded}>
        <Stack.Screen name="(workspace)" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="chat-branches" />
        <Stack.Screen name="collection/[id]" />
        <Stack.Screen name="document/[id]" />
        <Stack.Screen name="study" />
        <Stack.Screen name="personas" />
        <Stack.Screen name="memory" />
        <Stack.Screen name="compare" />
        <Stack.Screen name="benchmark" />
        <Stack.Screen name="ocr" />
        <Stack.Screen name="voice" />
        <Stack.Screen name="generation" />
        <Stack.Screen name="privacy" />
        <Stack.Screen name="graph" />
        <Stack.Screen name="about" />
        <Stack.Screen name="about-us" />
        <Stack.Screen name="help" />
        <Stack.Screen name="privacy-policy" />
        <Stack.Screen name="terms" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="appearance" />
        <Stack.Screen name="accessibility" />
        <Stack.Screen name="applock" />
        <Stack.Screen name="backupexport" />
        <Stack.Screen name="deletedata" />
        <Stack.Screen name="storage" />
        <Stack.Screen name="documents" />
        <Stack.Screen name="document-details" />
        <Stack.Screen name="document-revisions" />
        <Stack.Screen name="document-bookmarks" />
        <Stack.Screen name="docsummary" />
        <Stack.Screen name="knowledge-search" />
        <Stack.Screen name="model/[id]" />
        <Stack.Screen name="models-discover" />
        <Stack.Screen name="downloads" />
        <Stack.Screen name="model-setup" />
        <Stack.Screen name="providers" />
        <Stack.Screen name="provideradd" />
        <Stack.Screen name="savednotes" />
        <Stack.Screen name="prompt-library" />
        <Stack.Screen name="study-flashcards" />
        <Stack.Screen name="quiz-config" />
        <Stack.Screen name="study-quiz" />
        <Stack.Screen name="quiz-results" />
        <Stack.Screen name="localonly" />
        <Stack.Screen name="homeserver" />
        <Stack.Screen name="resourcemanager" />
        <Stack.Screen name="voicesettings" />
        <Stack.Screen name="devicesync" />
        <Stack.Screen name="workspaces" />
        <Stack.Screen name="create-workspace" />
        <Stack.Screen name="workspace-switcher" />
        <Stack.Screen name="edit-workspace-passphrase" />
        <Stack.Screen name="set-change-vault-pin" />
        <Stack.Screen name="change-vault-pin" />
        <Stack.Screen name="tour/[id]" />
      </Stack.Protected>
    </Stack> : <Page><Gem /><Heading title="Knoveliq" />
      <Notice error={state.status === 'error'} message={state.status === 'loading' ? 'Opening your workspace…' : state.message} />
      {resetError && <Notice error message="Some local data could not be erased. Try again or restart the app." />}
      {state.status === 'error' && <Button label="Try again" onPress={() => { void load(); }} />}
      {state.status === 'error' && <Button quiet danger label="Reset workspace" onPress={resetWorkspace} />}
    </Page>}

    <ToastHost />

    <ConfirmDialog visible={confirmingReset}
      title="Reset this device?"
      message="This permanently deletes the encrypted workspace, its keys and downloaded models on this device. It cannot be undone."
      confirmLabel="Reset"
      onCancel={() => setConfirmingReset(false)}
      onConfirm={doReset} />
  </>;
}
