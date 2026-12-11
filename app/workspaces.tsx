import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Copy, Page, SectionHeader } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { workspaceIconName } from '@/features/workspace/identity';
import { workspace } from '@/database/workspace';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

const MODE_LABEL: Record<ExecutionMode, string> = { sealed: 'Sealed', cloud: 'Open', home: 'Home network' };

export default function Workspaces() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkspace();
  const ready = state.status === 'ready';
  const [stats, setStats] = useState<{ documents: number; chats: number; collections: number }>({ documents: 0, chats: 0, collections: 0 });

  useFocusEffect(useCallback(() => {
    let active = true;
    void Promise.all([workspace.stats.storage(), workspace.collections.list()]).then(([counts, collections]) => {
      if (!active) return;
      setStats({ documents: counts?.documents ?? 0, chats: counts?.chats ?? 0, collections: collections.length });
    }).catch(() => undefined);
    return () => { active = false; };
  }, []));

  const name = ready ? state.workspaceName : 'Personal Study';
  const icon = workspaceIconName(ready ? state.workspaceIcon : 'book');
  const mode: ExecutionMode = ready ? state.mode : 'sealed';

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Workspaces" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
      right={<Text style={[styles.badge, { color: colors.textVariant, borderColor: colors.outline, backgroundColor: colors.container }]}>1 vault</Text>} />

    <Card style={styles.summary}>
      <Icon name="database-lock" size={22} color={colors.sealed} />
      <View style={styles.summaryMain}>
        <Copy variant="heading">Isolated local vaults</Copy>
        <Copy muted>Each workspace keeps its own encrypted SQLCipher database, documents, chats and privacy rules. This build keeps one encrypted vault per install.</Copy>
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
    <Card style={styles.planned}>
      <View style={styles.plannedRow}>
        <Icon name="layers-outline" size={22} color={colors.textVariant} />
        <View style={styles.summaryMain}>
          <Copy variant="heading">More vaults, coming later</Copy>
          <Copy muted>Additional isolated vaults and encrypted per-vault passphrases are planned. This device keeps a single encrypted workspace for now, so a switch would duplicate storage rather than create real isolation.</Copy>
        </View>
        <Tag label="Planned" tone="warning" />
      </View>
    </Card>

    <Button label="Create new workspace" onPress={() => router.push('/create-workspace')} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  badge: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 4 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  summaryMain: { flex: 1, gap: 4 },
  current: { gap: 12 },
  currentTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  currentMain: { flex: 1, minWidth: 0, gap: 4 },
  currentTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24, flexShrink: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  currentFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  sealedChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  small: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14 },
  actions: { flexDirection: 'row', gap: 8, flexShrink: 1 },
  planned: {},
  plannedRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
});
