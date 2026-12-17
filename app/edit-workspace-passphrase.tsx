import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, ConfirmDialog, Copy, Field, Notice, Page, SectionHeader } from '@/components/atelier';
import { DetailHeader, Icon, Toggle } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { WORKSPACE_ICONS } from '@/features/workspace/identity';
import { isLockEnabled } from '@/features/lock/lock';
import { useHeavyWorkActive } from '@/resources/useHeavyWork';
import { useTheme } from '@/theme';

export default function EditWorkspacePassphrase() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, changeMode, changeWorkspaceIdentity, deleteVault } = useWorkspace();
  const ready = state.status === 'ready';
  const vaultId = ready ? state.vaultId : null;
  const [name, setName] = useState(ready ? state.workspaceName : '');
  const [icon, setIcon] = useState(ready ? state.workspaceIcon : WORKSPACE_ICONS[1]?.value ?? 'book');
  const [mode, setMode] = useState<ExecutionMode>(ready ? state.mode : 'sealed');
  const [lockEnabled, setLockEnabled] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const busyWork = useHeavyWorkActive();

  const refresh = useCallback(() => {
    if (!vaultId) {
      setLockEnabled(false);
      return;
    }
    void isLockEnabled(vaultId).then(setLockEnabled).catch(() => setLockEnabled(false));
  }, [vaultId]);
  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  function onToggleLock(next: boolean) {
    router.push(next ? '/set-change-vault-pin' : '/applock');
  }

  function onDelete() {
    if (state.status !== 'ready') return;
    setConfirmingDelete(true);
  }

  async function onSave() {
    if (!name.trim()) {
      setError('Give the workspace a name.');
      return;
    }
    setBusy(true);
    try {
      await changeWorkspaceIdentity(name, icon);
      await changeMode(mode);
      router.back();
    } catch {
      setError('Could not save workspace changes.');
    } finally {
      setBusy(false);
    }
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace('/workspaces'));
  const modeColor = (value: ExecutionMode) => value === 'cloud' ? colors.open : value === 'home' ? colors.homeNetwork : colors.sealed;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Edit Workspace" onBack={back} right={<Text style={[styles.badge, { color: colors.sealed, backgroundColor: colors.primaryContainer, borderColor: colors.gold }]}>{mode === 'sealed' ? 'Sealed' : mode === 'home' ? 'Home' : 'Open'}</Text>} />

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
        return <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => setMode(value)}
          style={[styles.modeCard, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: colors.containerLow }]}>
          <Icon name={value === 'sealed' ? 'shield-outline' : value === 'home' ? 'router' : 'cloud-outline'} size={20} color={modeColor(value)} />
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
          <Text style={[styles.modeLabel, { color: colors.text }]}>Require vault PIN</Text>
          <Text style={[styles.modeDescription, { color: colors.textVariant }]}>Managed in App Lock; changing it requires the current PIN.</Text>
        </View>
        <Toggle value={lockEnabled} onChange={onToggleLock} label="Require vault PIN" />
      </View>
    </Card>

    <SectionHeader title="Vault passphrase" />
    <Card style={styles.passCard}>
      <View style={styles.lockRow}>
        <Icon name="key-outline" size={20} color={colors.sealed} />
        <View style={styles.modeMain}>
          <Text style={[styles.modeLabel, { color: colors.text }]}>Backup passphrase</Text>
          <Text style={[styles.modeDescription, { color: colors.textVariant }]}>
            A passphrase protects encrypted backups (scrypt + XChaCha20-Poly1305). It is set per export and never stored.
          </Text>
        </View>
      </View>
      <Button quiet label="Open backup & export" onPress={() => router.push('/backupexport')} />
    </Card>

    {error && <Notice error message={error} />}
    <Button disabled={busy} label="Save workspace changes" onPress={() => void onSave()} />

    {busyWork && <Notice message="Finish or cancel AI work before deleting a workspace." />}
    <Card style={styles.danger}>
      <View style={styles.lockRow}>
        <Icon name="delete-outline" size={22} color={colors.error} />
        <View style={styles.modeMain}>
          <Text style={[styles.modeLabel, { color: colors.error }]}>Delete this workspace</Text>
          <Text style={[styles.modeDescription, { color: colors.textVariant }]}>Permanently erase this vault’s documents and chats</Text>
        </View>
        <Button quiet danger label="Delete" disabled={busyWork} onPress={onDelete} />
      </View>
    </Card>

    <ConfirmDialog visible={confirmingDelete}
      title="Delete this workspace?"
      message="This permanently erases this workspace’s encrypted database, documents and chats. Other workspaces are not affected. It cannot be undone."
      onCancel={() => setConfirmingDelete(false)}
      onConfirm={() => {
        setConfirmingDelete(false);
        if (state.status !== 'ready') return;
        setError(null);
        void deleteVault(state.vaultId)
          .then(() => router.replace('/workspaces'))
          .catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not delete this workspace.'));
      }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  group: { gap: 8 },
  badge: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 4 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconCell: { width: 56, height: 52, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modeCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  modeMain: { flex: 1, minWidth: 0, gap: 2 },
  modeLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  modeDescription: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  radio: { fontSize: 20, lineHeight: 24 },
  lockCard: { padding: 16 },
  lockRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  passCard: { gap: 12 },
  danger: { borderColor: 'transparent' },
});
