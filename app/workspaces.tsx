import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Copy, Notice, Page, SectionHeader } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { effectiveMode } from '@/features/workspace/mode';
import { workspaceIconName } from '@/features/workspace/identity';
import { workspace } from '@/database/workspace';
import { useHeavyWorkActive } from '@/resources/useHeavyWork';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

const MODE_LABEL: Record<ExecutionMode, string> = { sealed: 'Sealed', cloud: 'Open', home: 'Home network' };

export default function Workspaces() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, switchVault } = useWorkspace();
  const ready = state.status === 'ready';
  const vaults = ready ? state.vaults : [];
  const activeId = ready ? state.vaultId : '';
  const active = vaults.find((vault) => vault.id === activeId);
  const others = vaults.filter((vault) => vault.id !== activeId);
  const [stats, setStats] = useState({ documents: 0, chats: 0, collections: 0 });
  const [error, setError] = useState<string | null>(null);
  const busy = useHeavyWorkActive();

  useFocusEffect(useCallback(() => {
    let activeRequest = true;
    void Promise.all([workspace.stats.storage(), workspace.collections.list()]).then(([counts, collections]) => {
      if (!activeRequest) return;
      setStats({ documents: counts?.documents ?? 0, chats: counts?.chats ?? 0, collections: collections.length });
    }).catch(() => undefined);
    return () => { activeRequest = false; };
  }, []));

  const name = active?.name ?? 'Personal Study';
  const icon = workspaceIconName(active?.icon ?? 'book');
  const mode: ExecutionMode = ready ? effectiveMode(state.mode) : 'sealed';

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Workspaces" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
      right={<Text style={[styles.badge, { color: colors.textVariant, borderColor: colors.outline, backgroundColor: colors.container }]}>{formatCount(vaults.length, 'vault', 'vaults')}</Text>} />

    {busy && <Notice message="Finish or cancel AI work before switching or creating a workspace." />}
    {error && <Notice error message={error} />}

    <Card style={styles.summary}>
      <Icon name="database-lock" size={22} color={colors.sealed} />
      <View style={styles.summaryMain}>
        <Copy variant="heading">Isolated local vaults</Copy>
        <Copy muted>Each workspace keeps its own encrypted SQLCipher database, key, documents, chats and privacy rules.</Copy>
      </View>
    </Card>

    <SectionHeader title="Current workspace" />
    <Card style={styles.current}>
      <View style={styles.currentTop}>
        <View style={[styles.iconBox, { backgroundColor: colors.primaryContainer }]}>
          <Icon name={icon} size={22} color={colors.sealed} />
        </View>
        <View style={styles.currentMain}>
          <View style={styles.currentTitleRow}>
            <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>{name}</Text>
            <Tag label="Active" />
          </View>
          <Text style={[styles.mono, { color: colors.textVariant }]}>{formatCount(stats.documents, 'doc')} · {formatCount(stats.chats, 'chat')} · {formatCount(stats.collections, 'collection')}</Text>
        </View>
      </View>
      <View style={[styles.currentFooter, { borderTopColor: colors.outline }]}>
        <View style={styles.sealedChip}>
          <Icon name="shield-check-outline" size={14} color={colors.sealed} />
          <Text style={[styles.small, { color: colors.sealed }]}>{MODE_LABEL[mode]} default</Text>
        </View>
        <View style={styles.actions}>
          <Button quiet label="Edit" onPress={() => router.push('/edit-workspace-passphrase')} />
          <Button quiet label="Backup" onPress={() => router.push('/backupexport')} />
        </View>
      </View>
    </Card>

    <SectionHeader title="Other workspaces" />
    {others.length === 0
      ? <Card><Copy muted>Only this vault exists. Create another to keep separate encrypted workspaces on the same device.</Copy></Card>
      : others.map((vault) => <Pressable key={vault.id} disabled={busy}
        accessibilityRole={busy ? undefined : 'button'}
        accessibilityLabel={`${vault.name}${busy ? ', wait for AI work' : ', switch'}`}
        onPress={busy ? undefined : () => {
          setError(null);
          void switchVault(vault.id).catch((cause) => setError(cause instanceof Error ? cause.message : 'Could not switch workspace.'));
        }}
        style={({ pressed }) => [styles.otherRow, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed && !busy ? 0.8 : 1 }]}>
        <View style={[styles.iconBox, { borderColor: colors.outline, backgroundColor: colors.container }]}>
          <Icon name={workspaceIconName(vault.icon)} size={22} color={colors.accent} />
        </View>
        <View style={styles.currentMain}>
          <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>{vault.name}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>Isolated vault</Text>
        </View>
        <Text style={[styles.switch, { color: busy ? colors.textVariant : colors.accent }]}>{busy ? 'Wait' : 'Switch'}</Text>
      </Pressable>)}

    <Button label="Create new workspace" disabled={busy} onPress={() => router.push('/create-workspace')} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  badge: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 4 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  summaryMain: { flex: 1, gap: 4 },
  current: { gap: 12 },
  currentTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  currentMain: { flex: 1, minWidth: 0, gap: 4 },
  currentTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24, flexShrink: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  currentFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  sealedChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  small: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14 },
  actions: { flexDirection: 'row', gap: 8, flexShrink: 1 },
  otherRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  switch: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
});
