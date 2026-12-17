import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Copy, Field, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Toggle } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { WORKSPACE_ICONS } from '@/features/workspace/identity';
import { useHeavyWorkActive } from '@/resources/useHeavyWork';
import { useTheme } from '@/theme';

export default function CreateWorkspace() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, createVault } = useWorkspace();
  const ready = state.status === 'ready';
  const [name, setName] = useState('');
  const [icon, setIcon] = useState(WORKSPACE_ICONS[1]?.value ?? 'book');
  const [mode, setMode] = useState<ExecutionMode>(ready ? state.mode : 'sealed');
  const [requireLock, setRequireLock] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyWork = useHeavyWorkActive();

  async function onCreate() {
    if (!name.trim()) {
      setError('Give the workspace a name.');
      return;
    }
    setBusy(true);
    try {
      await createVault(name, icon, mode);
      if (requireLock) setTimeout(() => router.replace('/set-change-vault-pin'), 250);
      else router.replace('/');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create the workspace.');
    } finally {
      setBusy(false);
    }
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Create Workspace" onBack={() => (router.canGoBack() ? router.back() : router.replace('/workspaces'))} />

    {busyWork && <Notice message="Finish or cancel AI work before creating a workspace." />}

    <Copy muted>Creates a new isolated vault with its own encrypted database and key. Downloaded models are shared across vaults.</Copy>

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
        ['cloud', 'Allow approved providers', 'Permit Open mode with exact-payload preview.'],
        ['home', 'Allow a home server', 'Permit Home network mode for your own approved server.']] as const).map(([value, label, description]) => {
        const selected = mode === value;
        const color = value === 'sealed' ? colors.sealed : value === 'home' ? colors.homeNetwork : colors.open;
        return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => setMode(value)}
          style={[styles.modeCard, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: colors.containerLow }]}>
          <Icon name={value === 'sealed' ? 'shield-outline' : value === 'home' ? 'router' : 'cloud-outline'} size={20} color={color} />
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
          <Text style={[styles.modeDescription, { color: colors.textVariant }]}>Set a 4, 6, or 8 digit PIN for this new vault after creating.</Text>
        </View>
        <Toggle value={requireLock} onChange={setRequireLock} label="Require a vault PIN" />
      </View>
    </Card>

    {error && <Notice error message={error} />}
    <Button disabled={busy || busyWork} label={busy ? 'Creating…' : 'Create & switch to vault'} onPress={() => void onCreate()} />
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
