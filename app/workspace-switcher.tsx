import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Copy, Gem, Page } from '@/components/atelier';
import { Icon, ModePill, Tag } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { workspaceIconName } from '@/features/workspace/identity';
import { workspace } from '@/database/workspace';
import { formatCount } from '@/format';
import { useTheme, type ExecutionTone } from '@/theme';

export default function WorkspaceSwitcher() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkspace();
  const ready = state.status === 'ready';
  const [counts, setCounts] = useState({ documents: 0, chats: 0 });

  useFocusEffect(useCallback(() => {
    let active = true;
    void workspace.stats.storage().then((value) => {
      if (active) setCounts({ documents: value?.documents ?? 0, chats: value?.chats ?? 0 });
    }).catch(() => undefined);
    return () => { active = false; };
  }, []));

  const name = ready ? state.workspaceName : 'Personal Study';
  const icon = workspaceIconName(ready ? state.workspaceIcon : 'book');
  const mode: ExecutionMode = ready ? state.mode : 'sealed';
  const tone: ExecutionTone = mode === 'cloud' ? 'open' : mode === 'home' ? 'home' : 'sealed';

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

      <Pressable accessibilityRole="button" accessibilityLabel={`${name}, active workspace`} onPress={() => router.back()}
        style={[styles.vaultRow, { backgroundColor: colors.containerLow, borderColor: colors.gold }]}>
        <View style={[styles.vaultIcon, { backgroundColor: colors.primaryContainer }]}>
          <Icon name={icon} size={22} color={colors.sealed} />
        </View>
        <View style={styles.vaultMain}>
          <Text numberOfLines={1} style={[styles.vaultName, { color: colors.text }]}>{name}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>{formatCount(counts.documents, 'doc')} · {formatCount(counts.chats, 'chat')} · {mode === 'sealed' ? 'Sealed' : mode === 'home' ? 'Home' : 'Open'}</Text>
        </View>
        <Icon name="check-circle" size={22} color={colors.sealed} />
      </Pressable>

      <View style={[styles.planned, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Icon name="layers-outline" size={20} color={colors.textVariant} />
        <View style={styles.vaultMain}>
          <Copy variant="label">More isolated vaults</Copy>
          <Copy variant="labelSm" muted>One encrypted vault per install in this build; additional vaults and passphrases are planned.</Copy>
        </View>
        <Tag label="Planned" tone="warning" />
      </View>

      <Button label="Create new workspace" onPress={() => router.replace('/create-workspace')} />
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
  vaultRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  vaultIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  vaultMain: { flex: 1, minWidth: 0, gap: 2 },
  vaultName: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  planned: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
});
