import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Copy, Page, ScreenHeader } from '@/components/atelier';
import { Icon, Tag, type IconName } from '@/components/shell';
import { useWorkspace } from '@/features/workspace/state';
import { effectiveMode } from '@/features/workspace/mode';
import { isLockEnabled } from '@/features/lock/lock';
import { workspace, type OutboundRow } from '@/database/workspace';
import { destinationHost, OUTCOME_LABEL, outcomeTone } from '@/privacy/audit';
import { useTheme } from '@/theme';

const formatTime = (value: number) => {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return '';
  }
};

const OUTCOME_ICON: Record<string, IconName> = { sent: 'cloud-check-outline', denied: 'shield-check-outline', failed: 'alert-circle-outline', sealed: 'shield-lock-outline' };

export default function Privacy() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkspace();
  const vaultId = state.status === 'ready' ? state.vaultId : null;
  const [entries, setEntries] = useState<OutboundRow[]>([]);
  const [localOnly, setLocalOnly] = useState(0);
  const [lockOn, setLockOn] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [rows, collections, lock] = await Promise.all([
        workspace.audit.list(120),
        workspace.collections.list().catch(() => []),
        vaultId ? isLockEnabled(vaultId).catch(() => false) : Promise.resolve(false),
      ]);
      setEntries(rows);
      setLocalOnly(collections.filter((collection) => collection.localOnly).length);
      setLockOn(lock);
      setError(false);
    } catch {
      setError(true);
    }
  }, [vaultId]);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  function clear() {
    setBusy(true);
    void workspace.audit.clear().then(refresh).catch(() => setError(true)).finally(() => setBusy(false));
  }

  const mode = state.status === 'ready' ? effectiveMode(state.mode) : 'sealed';
  const modeLabel = mode === 'sealed' ? 'Sealed · local-only' : mode === 'cloud' ? 'Open · cloud AI' : 'Home network';

  return <Page contentStyle={styles.page}>
    <ScreenHeader title="Privacy Center" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />

    <Pressable accessibilityRole="button" accessibilityLabel="Change privacy mode" onPress={() => router.push('/settings?mode=1')}
      style={({ pressed }) => [styles.modeCard, { borderColor: colors.gold, backgroundColor: colors.primaryContainer, opacity: pressed ? 0.8 : 1 }]}>
      <View style={styles.modeMain}>
        <View style={[styles.modeIcon, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
          <Icon name={mode === 'sealed' ? 'shield-check-outline' : mode === 'cloud' ? 'cloud-outline' : 'home-assistant'} size={22} color={colors.sealed} />
        </View>
        <View style={styles.modeText}>
          <Text style={[styles.overline, { color: colors.textVariant }]}>Default mode</Text>
          <Text style={[styles.modeTitle, { color: colors.text }]}>{modeLabel}</Text>
        </View>
      </View>
      <Icon name="chevron-right" size={20} color={colors.sealed} />
    </Pressable>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <ControlRow label="Local-only rules" value={`${localOnly} locked ${localOnly === 1 ? 'collection' : 'collections'}`} onPress={() => router.push('/localonly')} />
      <ControlRow label="App lock" value={lockOn ? 'PIN enabled' : 'Off'} onPress={() => router.push('/applock')} />
      <View style={[styles.row, styles.rowBorder, { borderBottomColor: colors.outline }]}>
        <View style={styles.rowMain}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>Encryption at rest</Text>
          <Text style={[styles.rowValue, { color: colors.sealed }]}>SQLCipher AES-256 · Keystore-backed keys</Text>
        </View>
        <Icon name="shield-check" size={18} color={colors.sealed} />
      </View>
      <ControlRow label="Online activity log" value={`${entries.length} ${entries.length === 1 ? 'request' : 'requests'}`} />
      <View style={styles.row}>
        <View style={styles.rowMain}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>Analytics</Text>
          <Text style={[styles.rowValue, { color: colors.textVariant }]}>Off by default</Text>
        </View>
        <View style={[styles.switchTrack, { backgroundColor: colors.container, borderColor: colors.outline }]}>
          <View style={[styles.switchKnob, { backgroundColor: colors.textVariant }]} />
        </View>
      </View>
    </View>

    <View style={styles.actions}>
      <Button quiet label="Export my data" onPress={() => router.push('/backupexport')} />
      <Button quiet danger label="Delete all data" onPress={() => router.push('/deletedata')} />
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Online activity log</Text>
      <Text style={[styles.caption, { color: colors.textVariant }]}>
        Each entry is recorded on this device. Only the destination, provider label, model, truncated digest, outcome and time are stored — never message content or documents. The log covers provider requests and model downloads.
      </Text>
    </View>

    {error && <Text style={[styles.caption, { color: colors.error }]}>Could not read the audit log.</Text>}
    {!error && entries.length === 0 && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Text style={[styles.rowLabel, { color: colors.text }]}>Nothing recorded yet</Text>
      <Text style={[styles.rowValue, { color: colors.textVariant }]}>When you send an approved request to a provider, or the app blocks one, it appears here.</Text>
    </View>}

    {entries.map((entry) => <View key={entry.id} style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.entryTop}>
        <View style={styles.entryOutcome}>
          <Icon name={OUTCOME_ICON[entry.outcome] ?? 'cloud-outline'} size={16} color={outcomeTone(entry.outcome) === 'error' ? colors.error : outcomeTone(entry.outcome) === 'muted' ? colors.textVariant : colors.sealed} />
          <Tag label={outcomeLabel(entry)} tone={outcomeTone(entry.outcome) === 'error' ? 'error' : 'sealed'} />
        </View>
        <Text style={[styles.mono, { color: colors.textMuted }]}>{formatTime(entry.createdAt)}</Text>
      </View>
      <Text numberOfLines={1} style={[styles.rowLabel, { color: colors.text }]}>{destinationHost(entry.destination)}</Text>
      <Text numberOfLines={1} style={[styles.mono, { color: colors.textVariant }]}>{entry.destination}</Text>
      {(entry.providerLabel || entry.model) && <Text style={[styles.mono, { color: colors.textVariant }]}>[{entry.providerLabel ?? 'Provider'}] {entry.model ?? ''}</Text>}
      {entry.digest && <Text numberOfLines={1} style={[styles.mono, { color: colors.textMuted }]}>digest {entry.digest.slice(0, 16)}…</Text>}
      {entry.status !== null && <Text style={[styles.mono, { color: colors.textMuted }]}>HTTP {entry.status}</Text>}
    </View>)}

    {entries.length > 0 && <Button quiet label={busy ? 'Clearing…' : 'Clear audit log'} disabled={busy} onPress={() => setConfirmingClear(true)} />}

    <ConfirmDialog visible={confirmingClear}
      title="Clear the audit log?"
      message="This removes the local record of outbound requests. It does not change anything at a provider."
      confirmLabel="Clear"
      onCancel={() => setConfirmingClear(false)}
      onConfirm={() => { setConfirmingClear(false); clear(); }} />
  </Page>;
}

function outcomeLabel(entry: OutboundRow): string {
  if (entry.providerLabel === 'Model download') {
    if (entry.outcome === 'sent') return 'Downloaded';
    if (entry.outcome === 'failed') return 'Download failed';
  }
  return OUTCOME_LABEL[entry.outcome] ?? entry.outcome;
}

function ControlRow({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  const { colors } = useTheme();
  const content = <>
    <View style={styles.rowMain}>
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.textVariant }]}>{value}</Text>
    </View>
    <Icon name="chevron-right" size={20} color={colors.textVariant} />
  </>;
  const style = [styles.row, styles.rowBorder, { borderBottomColor: colors.outline }];
  if (!onPress) return <View style={style}>{content}</View>;
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [...style, { opacity: pressed ? 0.65 : 1 }]}>{content}</Pressable>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  modeCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  modeMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  modeIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  modeText: { gap: 2, flex: 1, minWidth: 0 },
  overline: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  modeTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 4, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 56, paddingVertical: 10 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  rowValue: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  switchTrack: { width: 44, height: 24, borderRadius: 12, borderWidth: 1, justifyContent: 'center', paddingHorizontal: 2 },
  switchKnob: { width: 18, height: 18, borderRadius: 9 },
  actions: { gap: 8 },
  section: { gap: 6 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  entryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  entryOutcome: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
});
