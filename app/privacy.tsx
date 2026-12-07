import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { Badge, Button, Card, Copy, EmptyState, Notice, Page, ScreenHeader } from '@/components/atelier';
import { workspace, type OutboundRow } from '@/database/workspace';
import { destinationHost, OUTCOME_LABEL, outcomeTone } from '@/privacy/audit';

const formatTime = (value: number) => {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return '';
  }
};

export default function Privacy() {
  const router = useRouter();
  const [entries, setEntries] = useState<OutboundRow[]>([]);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    try {
      setEntries(await workspace.audit.list(120));
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  function clear() {
    Alert.alert('Clear the audit log?', 'This removes the local record of outbound requests. It does not change anything at a provider.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => {
        setBusy(true);
        void workspace.audit.clear().then(refresh).catch(() => setError(true)).finally(() => setBusy(false));
      } },
    ]);
  }

  return <Page>
    <ScreenHeader title="Privacy" subtitle="A local record of every outbound request attempt." onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    <Card>
      <Copy variant="heading">How this works</Copy>
      <Copy muted>Each entry is created on this device. Only the destination host, provider label, model, truncated payload digest, outcome and time are stored — never the message content or your documents.</Copy>
      <Copy variant="monoSm" muted>Sealed mode blocks every request before it leaves the device.</Copy>
    </Card>

    {error && <Notice error message="Could not read the audit log." />}
    {!error && entries.length === 0 && <EmptyState title="Nothing recorded yet" body="When you send an approved request to a provider, or the app blocks one, it appears here." />}

    {entries.map((entry) => <Card key={entry.id}>
      <View style={styles.row}>
        <Badge label={OUTCOME_LABEL[entry.outcome] ?? entry.outcome} tone={outcomeTone(entry.outcome)} />
        <Copy variant="monoSm" muted>{formatTime(entry.createdAt)}</Copy>
      </View>
      <Copy variant="label" numberOfLines={1}>{destinationHost(entry.destination)}</Copy>
      <Copy variant="monoSm" muted numberOfLines={1}>{entry.destination}</Copy>
      {(entry.providerLabel || entry.model) && <Copy variant="monoSm" muted>[{entry.providerLabel ?? 'Provider'}] {entry.model ?? ''}</Copy>}
      {entry.digest && <Copy variant="monoSm" muted numberOfLines={1}>digest {entry.digest.slice(0, 16)}…</Copy>}
      {entry.status !== null && <Copy variant="monoSm" muted>HTTP {entry.status}</Copy>}
    </Card>)}

    {entries.length > 0 && <Button quiet label={busy ? 'Clearing…' : 'Clear audit log'} disabled={busy} onPress={clear} />}
  </Page>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
});
