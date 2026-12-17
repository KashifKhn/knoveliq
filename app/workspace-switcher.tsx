import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Copy, Gem, Notice, Page } from '@/components/atelier';
import { Icon, ModePill, Tag } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { effectiveMode, executionTone } from '@/features/workspace/mode';
import { workspaceIconName } from '@/features/workspace/identity';
import { workspace } from '@/database/workspace';
import { useHeavyWorkActive } from '@/resources/useHeavyWork';
import { formatCount } from '@/format';
import { useTheme, type ExecutionTone } from '@/theme';

export default function WorkspaceSwitcher() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state, switchVault } = useWorkspace();
  const ready = state.status === 'ready';
  const vaults = ready ? state.vaults : [];
  const activeId = ready ? state.vaultId : '';
  const active = vaults.find((vault) => vault.id === activeId);
  const [counts, setCounts] = useState({ documents: 0, chats: 0 });
  const [switching, setSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useHeavyWorkActive();

  useFocusEffect(useCallback(() => {
    let current = true;
    void workspace.stats.storage().then((value) => {
      if (current) setCounts({ documents: value?.documents ?? 0, chats: value?.chats ?? 0 });
    }).catch(() => undefined);
    return () => { current = false; };
  }, []));

  const name = active?.name ?? 'Personal Study';
  const icon = workspaceIconName(active?.icon ?? 'book');
  const mode: ExecutionMode = ready ? effectiveMode(state.mode) : 'sealed';
  const tone: ExecutionTone = executionTone(mode);

  function choose(id: string) {
    if (id === activeId) {
      router.back();
      return;
    }
    if (busy || switching) {
      setError('Finish or cancel AI work before switching workspaces.');
      return;
    }
    setSwitching(true);
    setError(null);
    void switchVault(id)
      .then(() => router.replace('/'))
      .catch((cause) => {
        setError(cause instanceof Error ? cause.message : 'Could not switch workspace.');
        setSwitching(false);
      });
  }

  return <Page scroll={false} contentStyle={styles.content}>
    <View style={styles.preview} pointerEvents="none">
      <View style={styles.previewInner}>
        <View style={styles.gemRow}>
          <Gem size={26} />
          <ModePill mode={tone} />
        </View>
        <Text style={[styles.greeting, { color: colors.brandDepth }]}>Good evening</Text>
        <View style={[styles.nameChip, { backgroundColor: colors.container, borderColor: colors.outline }]}>
          <Icon name={icon} size={15} color={colors.accent} />
          <Text style={[styles.small, { color: colors.textVariant }]}>{name}</Text>
          <Icon name="chevron-down" size={16} color={colors.textVariant} />
        </View>
        <View style={[styles.fakeSearch, { backgroundColor: colors.containerLow, borderColor: colors.outline }]}>
          <Text style={[styles.small, { color: colors.textMuted }]}>Ask anything about your knowledge…</Text>
        </View>
      </View>
    </View>

    <Pressable style={[styles.scrim, { backgroundColor: colors.scrim }]} accessibilityRole="button" accessibilityLabel="Close workspace switcher" onPress={() => router.back()} />

    <View style={[styles.sheet, { backgroundColor: colors.surfaceHigh, borderColor: colors.outline }]}>
      <View style={[styles.grabber, { backgroundColor: colors.outline }]} />
      <View style={styles.sheetHeader}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.brandDepth }]}>Switch workspace</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/workspaces')} hitSlop={8}>
          <Text style={[styles.manage, { color: colors.accent }]}>Manage</Text>
        </Pressable>
      </View>
      {busy && <Copy variant="labelSm" muted>Finish or cancel AI work before switching or creating a workspace.</Copy>}
      {error && <Notice error message={error} />}

      <View style={styles.vaultList}>
        {vaults.map((vault) => {
          const isActive = vault.id === activeId;
          const locked = busy || switching;
          return <Pressable key={vault.id} disabled={locked && !isActive}
            accessibilityRole={locked && !isActive ? undefined : 'button'}
            accessibilityLabel={`${vault.name}${isActive ? ', active workspace' : locked ? ', wait for AI work' : ', switch'}`}
            onPress={() => choose(vault.id)}
            style={[styles.vaultRow, { backgroundColor: colors.containerLow, borderColor: isActive ? colors.gold : colors.outline, opacity: locked && !isActive ? 0.75 : 1 }]}>
            <View style={[styles.vaultIcon, { backgroundColor: isActive ? colors.primaryContainer : colors.container, borderColor: isActive ? 'transparent' : colors.outline }]}>
              <Icon name={workspaceIconName(vault.icon)} size={22} color={isActive ? colors.sealed : colors.accent} />
            </View>
            <View style={styles.vaultMain}>
              <Text numberOfLines={1} style={[styles.vaultName, { color: colors.text }]}>{vault.name}</Text>
              <Text style={[styles.mono, { color: colors.textVariant }]}>
                {isActive ? `${formatCount(counts.documents, 'doc')} · ${formatCount(counts.chats, 'chat')} · ${mode === 'sealed' ? 'Sealed' : mode === 'home' ? 'Home' : 'Open'}` : 'Isolated vault'}
              </Text>
            </View>
            {isActive ? <Icon name="check-circle" size={22} color={colors.sealed} /> : <Text style={[styles.switch, { color: locked ? colors.textVariant : colors.accent }]}>{switching ? 'Switching…' : locked ? 'Wait' : 'Switch'}</Text>}
          </Pressable>;
        })}
      </View>

      {vaults.length === 0 && <Tag label="No workspaces" tone="warning" />}

      <Button label="Create new workspace" disabled={busy || switching} onPress={() => router.replace('/create-workspace')} />
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  content: { padding: 0, gap: 0, flex: 1 },
  preview: { flex: 1, paddingHorizontal: 20, paddingTop: 24, opacity: 0.45 },
  previewInner: { gap: 16 },
  gemRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  greeting: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  nameChip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  small: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  fakeSearch: { minHeight: 56, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, justifyContent: 'center' },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32, gap: 16 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  manage: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  vaultList: { gap: 8 },
  vaultRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  vaultIcon: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  vaultMain: { flex: 1, minWidth: 0, gap: 2 },
  vaultName: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  switch: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
});
