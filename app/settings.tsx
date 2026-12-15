import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Dialog, MenuRow, Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader, Icon, SettingsRow } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { effectiveMode as resolveEffectiveMode } from '@/features/workspace/mode';
import { workspace, type ProviderConfig } from '@/database/workspace';
import { modelsDiskBytes } from '@/models/downloader';
import { useTheme, type TextSize, type ThemeChoice } from '@/theme';
import { formatCount } from '@/format';
import { Paths } from 'expo-file-system';
import { isLockEnabled } from '@/features/lock/lock';
import { PILOT_NOTICE, PROVIDER_REQUESTS_ENABLED } from '@/pilot';

const MODE_HELP: Record<ExecutionMode, string> = {
  sealed: 'Everything stays on this device. No app-initiated network requests; a model download you start is the only exception.',
  cloud: 'Approved requests are sent to a cloud provider you configure. Local-only material is always excluded.',
  home: 'Approved requests are sent to your own server. A private server still receives whatever you approve.',
};

const MODE_LABEL: Record<ExecutionMode, string> = {
  sealed: 'Sealed',
  cloud: 'Open · Cloud AI',
  home: 'Home network',
};

const THEME_LABEL: Record<ThemeChoice, string> = {
  dark: 'Aurum Night',
  light: 'Ivory Atelier',
  system: 'System',
};

const SIZE_LABEL: Record<TextSize, string> = {
  regular: 'Compact',
  large: 'Standard',
  larger: 'Large',
};

const GB = 1024 * 1024 * 1024;

export default function Settings() {
  const { state, changeMode } = useWorkspace();
  const vaultId = state.status === 'ready' ? state.vaultId : null;
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string }>();
  const { colors } = useTheme();
  const [modeOpen, setModeOpen] = useState(false);
  const [provider, setProvider] = useState<ProviderConfig | null>(null);
  const [storage, setStorage] = useState<{ documents: number; chunks: number; chats: number; messages: number; modelBytes: number } | null>(null);
  const [disk, setDisk] = useState<{ used: number; total: number } | null>(null);
  const [lockEnabled, setLockEnabled] = useState(false);

  const reload = useCallback(() => {
    void (async () => {
      const [counts, modelBytes, config, lock] = await Promise.all([
        workspace.stats.storage().catch(() => null),
        modelsDiskBytes().catch(() => 0),
        workspace.providers.get().catch(() => undefined),
        vaultId ? isLockEnabled(vaultId).catch(() => false) : Promise.resolve(false),
      ]);
      if (counts) setStorage({ ...counts, modelBytes });
      setProvider(config ?? null);
      setLockEnabled(lock);
    })();
    try {
      const total = Paths.totalDiskSpace;
      setDisk({ used: Math.max(0, total - Paths.availableDiskSpace), total });
    } catch {
      setDisk(null);
    }
  }, [vaultId]);

  useFocusEffect(useCallback(() => { reload(); return () => undefined; }, [reload]));

  useEffect(() => {
    if (params.mode === '1') setModeOpen(true);
  }, [params.mode]);

  const ready = state.status === 'ready';
  const mode: ExecutionMode = ready ? state.mode : 'sealed';
  const effectiveMode: ExecutionMode = resolveEffectiveMode(mode);
  const theme = ready ? state.theme : 'system';
  const textSize = ready ? state.textSize : 'regular';
  const usedGB = disk ? (disk.used / GB).toFixed(1) : '—';
  const totalGB = disk ? Math.max(1, Math.round(disk.total / GB)) : 12;
  const modelGB = storage ? (storage.modelBytes / GB).toFixed(1) : '0.0';

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Settings" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />

    <Notice message={PILOT_NOTICE} />

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Appearance</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Theme & text size" value={`${THEME_LABEL[theme]} · ${SIZE_LABEL[textSize]}`}
          onPress={() => router.push('/appearance')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Storage</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Open storage breakdown" onPress={() => router.push('/storage')}
        style={({ pressed }) => [styles.card, styles.storageCard, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.8 : 1 }]}>
        <View style={styles.storageTop}>
          <Text style={[styles.rowTitle, { color: colors.text }]}>Workspace total</Text>
          <View style={styles.storageRight}>
            <Text style={[styles.mono, { color: colors.textVariant }]}>{usedGB} / {totalGB} GB</Text>
            <Icon name="chevron-right" size={18} color={colors.textVariant} />
          </View>
        </View>
        <Progress value={disk?.used ?? 0} total={disk?.total ?? 1} />
        <Text style={[styles.caption, { color: colors.textVariant }]} numberOfLines={1}>
          Models {modelGB} GB · Library {formatCount(storage?.documents ?? 0, 'doc')} · Chats {formatCount(storage?.chats ?? 0, 'chat')}
        </Text>
      </Pressable>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Privacy & preferences</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Privacy Center" onPress={() => router.push('/privacy')} />
        <SettingsRow label="App lock" value={lockEnabled ? 'On' : 'Off'} onPress={() => router.push('/applock')} />
        <SettingsRow label="Backup and export" onPress={() => router.push('/backupexport')} />
        <SettingsRow label="Accessibility" onPress={() => router.push('/accessibility')} />
        <SettingsRow label="Notifications" onPress={() => router.push('/notifications')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>About & legal</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Help & FAQ" onPress={() => router.push('/help')} />
        <SettingsRow label="Product tour" onPress={() => router.push('/tour/home')} />
        <SettingsRow label="About Us" onPress={() => router.push('/about-us')} />
        <SettingsRow label="Privacy Policy" onPress={() => router.push('/privacy-policy')} />
        <SettingsRow label="Terms & Conditions" onPress={() => router.push('/terms')} />
        <SettingsRow label="About & licenses" value="v0.1.0 · Android" onPress={() => router.push('/about')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Workspace</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Workspaces" value={state.status === 'ready' ? state.workspaceName : 'Personal Study'} onPress={() => router.push('/workspaces')} />
        <SettingsRow label="Vault PIN" value={lockEnabled ? 'On' : 'Off'} onPress={() => router.push('/set-change-vault-pin')} />
        <SettingsRow label="Execution mode" value={PROVIDER_REQUESTS_ENABLED ? MODE_LABEL[mode] : 'Sealed · local-only'} onPress={() => setModeOpen(true)} />
        {PROVIDER_REQUESTS_ENABLED && mode !== 'sealed' && <SettingsRow label="Remote provider" value={provider?.label ?? 'Not configured'} onPress={() => router.push('/providers')} />}
        <SettingsRow label="Device sync" value="Planned" onPress={() => router.push('/devicesync')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Assistant</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Personas" onPress={() => router.push('/personas')} />
        <SettingsRow label="Memory" onPress={() => router.push('/memory')} />
        <SettingsRow label="Generation settings" onPress={() => router.push('/generation')} />
        <SettingsRow label="Knowledge map" onPress={() => router.push('/graph')} />
        <SettingsRow label="Compare models" onPress={() => router.push('/compare')} />
        <SettingsRow label="Voice transcription" onPress={() => router.push('/voice')} />
        <SettingsRow label="Voice playback" value="Planned" onPress={() => router.push('/voicesettings')} />
        <SettingsRow label="Study tools" onPress={() => router.push('/study')} last />
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Your data</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <SettingsRow label="Device benchmark" onPress={() => router.push('/benchmark')} />
        <SettingsRow label="Delete all app data" danger onPress={() => router.push('/deletedata')} last />
      </View>
    </View>

    <Dialog visible={modeOpen} title="Execution mode" onClose={() => setModeOpen(false)}>
      {!PROVIDER_REQUESTS_ENABLED && <Notice message="Local-only pilot: Open and Home modes are disabled." />}
      {(['sealed', 'cloud', 'home'] as ExecutionMode[])
        .filter((value) => PROVIDER_REQUESTS_ENABLED || value === 'sealed')
        .map((value) => <MenuRow key={value}
          label={`${effectiveMode === value ? '✓ ' : ''}${MODE_LABEL[value]}`} description={MODE_HELP[value]}
          onPress={() => { void changeMode(value); setModeOpen(false); }} />)}
      {PROVIDER_REQUESTS_ENABLED && <MenuRow label="Manage providers"
        onPress={() => { setModeOpen(false); router.push('/providers'); }} />}
      <Button quiet label="Close" onPress={() => setModeOpen(false)} />
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  storageCard: { padding: 16, gap: 8 },
  storageTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  storageRight: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  rowTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
});
