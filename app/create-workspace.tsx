import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Copy, Field, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Toggle } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { WORKSPACE_ICONS } from '@/features/workspace/identity';
import { isLockEnabled } from '@/features/lock/lock';
import { useTheme } from '@/theme';

export default function CreateWorkspace() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, changeMode, changeWorkspaceIdentity } = useWorkspace();
  const ready = state.status === 'ready';
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(WORKSPACE_ICONS[1]?.value ?? 'book');
  const [mode, setMode] = useState<ExecutionMode>(ready ? state.mode : 'sealed');
  const [requireLock, setRequireLock] = useState(true);
  const [lockEnabled, setLockEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useFocusEffect(useCallback(() => {
    void isLockEnabled().then(setLockEnabled).catch(() => setLockEnabled(false));
    return () => undefined;
  }, []));

  async function onCreate() {
    if (!name.trim()) {
      setError('Give the workspace a name.');
      return;
    }
    setBusy(true);
    try {
      await changeWorkspaceIdentity(name, icon);
      await changeMode(mode);
      if (requireLock && !lockEnabled) router.replace('/set-change-vault-pin');
      else router.replace('/');
    } catch {
      setError('Could not set up the workspace.');
    } finally {
      setBusy(false);
    }
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Create Workspace" onBack={() => (router.canGoBack() ? router.back() : router.replace('/workspaces'))} />

    <Notice message="This build keeps one encrypted vault per install. Creating a workspace sets up and names your current vault; true multi-vault isolation is planned." />

    <Field label="Workspace name" value={name} onChangeText={(text) => { setName(text); setError(null); }} placeholder="e.g. Client Research" autoCapitalize="sentences" />

    <View style={styles.group}>
      <Copy variant="label" muted>Vault icon</Copy>
      <View style={styles.iconGrid}>
        {WORKSPACE_ICONS.map((entry) => {
          const selected = entry.value === icon;
          return <Pressable key={entry.value} accessibilityRole="button" accessibilityLabel={`${entry.label} icon`} accessibilityState={{ selected }}
            onPress={() => setIcon(entry.value)}
            style={[styles.iconCell, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: selected ? colors.primaryContainer : colors.containerLow }]}>
            <Icon name={entry.icon} size={22} color={selected ? colors.sealed : colors.textVariant} />
          </Pressable>;
        })}
      </View>
    </View>

    <View style={styles.group}>
      <Copy variant="label" muted>Default privacy mode</Copy>
      {([['sealed', 'Sealed (on-device only)', 'Block all external providers in this vault.'],
        ['cloud', 'Allow approved providers', 'Permit Open mode with exact-payload preview.']] as const).map(([value, label, description]) => {
        const selected = mode === value;
        const color = value === 'sealed' ? colors.sealed : colors.open;
        return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => setMode(value)}
          style={[styles.modeCard, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: colors.containerLow }]}>
          <Icon name={value === 'sealed' ? 'shield-outline' : 'cloud-outline'} size={20} color={color} />
          <View style={styles.modeMain}>
            <Text style={[styles.modeLabel, { color: colors.text }]}>{label}</Text>
            <Text style={[styles.modeDescription, { color: colors.textVariant }]}>{description}</Text>
          </View>
          <Text style={[styles.radio, { color: selected ? colors.sealed : colors.textMuted }]}>{selected ? '◉' : '○'}</Text>
        </Pressable>;
      })}
    </View>

    <Card style={styles.lockCard}>
      <View style={styles.lockRow}>
        <Icon name="fingerprint" size={22} color={colors.accent} />
        <View style={styles.modeMain}>
          <Text style={[styles.modeLabel, { color: colors.text }]}>Require a vault PIN</Text>
          <Text style={[styles.modeDescription, { color: colors.textVariant }]}>{lockEnabled ? 'A PIN is already set for this vault.' : 'Set a 4, 6, or 8 digit PIN after creating.'}</Text>
        </View>
        <Toggle value={requireLock} onChange={setRequireLock} label="Require a vault PIN" />
      </View>
    </Card>

    {error && <Notice error message={error} />}
    <Button disabled={busy} label="Create & switch to vault" onPress={() => void onCreate()} />
    <Text style={[styles.footnote, { color: colors.textVariant }]}>Encrypted locally with SQLCipher</Text>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  group: { gap: 8 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconCell: { width: 56, height: 52, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modeCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  modeMain: { flex: 1, minWidth: 0, gap: 2 },
  modeLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  modeDescription: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  radio: { fontSize: 20, lineHeight: 24 },
  lockCard: { padding: 16 },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  footnote: { textAlign: 'center', fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
});
