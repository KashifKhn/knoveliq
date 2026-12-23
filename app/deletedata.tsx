import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { ConfirmDialog, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon } from '@/components/shell';
import { useWorkspace } from '@/features/workspace/state';
import { workspace } from '@/database/workspace';
import { modelsDiskBytes } from '@/models/downloader';
import { useTheme } from '@/theme';

const GB = 1024 * 1024 * 1024;

export default function DeleteData() {
  const router = useRouter();
  const { colors } = useTheme();
  const { load } = useWorkspace();
  const [counts, setCounts] = useState({ documents: 0, chats: 0, messages: 0, collections: 0, modelBytes: 0 });
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [confirmingErase, setConfirmingErase] = useState(false);

  const refresh = useCallback(() => {
    void Promise.all([
      workspace.stats.storage(),
      workspace.collections.list().catch(() => []),
      modelsDiskBytes().catch(() => 0),
    ]).then(([storage, collections, modelBytes]) => {
      const counts = storage ?? { documents: 0, chunks: 0, chats: 0, messages: 0 };
      setCounts({ documents: counts.documents, chats: counts.chats, messages: counts.messages, collections: collections.length, modelBytes });
    }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  function erase() {
    setBusy(true);
    setError(false);
    void (async () => {
      try {
        const { releaseAllEngines } = await import('@/engines/llm');
        const { clearChatConsents } = await import('@/privacy/chat-consent');
        const { revokeApproval } = await import('@/privacy/gateway');
        const { abortAllJobs } = await import('@/resources/cancellation');
        const { cancelAllDownloads } = await import('@/models/download-manager');
        abortAllJobs();
        await cancelAllDownloads();
        clearChatConsents();
        revokeApproval();
        await releaseAllEngines().catch(() => undefined);
        await workspace.wipe();
        await load();
        router.replace('/welcome');
      } catch {
        setError(true);
        setBusy(false);
      }
    })();
  }

  const confirmed = typed.trim().toUpperCase() === 'ERASE';

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Delete all data" danger onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />

    <View style={styles.warning}>
      <View style={[styles.warningIcon, { borderColor: colors.error, backgroundColor: colors.containerLow }]}>
        <Icon name="alert-outline" size={28} color={colors.error} />
      </View>
      <Text accessibilityRole="header" style={[styles.headline, { color: colors.text }]}>Erase all workspaces?</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        This permanently removes every encrypted workspace on this device, including each vault’s key. There is no cloud copy unless you exported a backup.
      </Text>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardLabel, { color: colors.text }]}>Will be permanently deleted</Text>
      <Removal label="Current workspace (all vaults are erased)" value={`${counts.documents} files · ${counts.collections} ${counts.collections === 1 ? 'collection' : 'collections'}`} />
      <Removal label="Chats & local memory" value={`${counts.chats} chats · ${counts.messages} messages`} />
      <Removal label="Downloaded offline models" value={`${(counts.modelBytes / GB).toFixed(2)} GB`} />
      <Removal label="Saved API keys &amp; vault PIN" value="Erased" danger />
    </View>

    <View style={styles.confirm}>
      <Text style={[styles.cardLabel, { color: colors.text }]}>Type ERASE to confirm</Text>
      <TextInput value={typed} onChangeText={setTyped} placeholder="ERASE" placeholderTextColor={colors.textMuted}
        accessibilityLabel="Type ERASE to confirm" autoCapitalize="characters" autoCorrect={false}
        style={[styles.input, { color: colors.text, borderColor: confirmed ? colors.error : colors.outline, backgroundColor: colors.containerLow }]} />
    </View>

    {error && <Notice error message="The local vault could not be erased. Try again." />}

    <View style={styles.actions}>
      <Pressable accessibilityRole="button" accessibilityLabel="Erase everything" disabled={!confirmed || busy} onPress={() => setConfirmingErase(true)}
        style={({ pressed }) => [styles.destructive, { backgroundColor: colors.error, opacity: !confirmed || busy ? 0.45 : pressed ? 0.85 : 1 }]}>
        <Icon name="delete-forever-outline" size={20} color={colors.onBrandDepth} />
        <Text style={[styles.destructiveLabel, { color: colors.onBrandDepth }]}>{busy ? 'Erasing…' : 'Erase everything'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Keep my data" onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))}
        style={({ pressed }) => [styles.keep, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
        <Text style={[styles.keepLabel, { color: colors.text }]}>Keep my data</Text>
      </Pressable>
    </View>

    <ConfirmDialog visible={confirmingErase}
      title="Erase everything?"
      message="This permanently removes every encrypted workspace on this device, including each vault’s key. There is no cloud copy unless you exported a backup."
      confirmLabel="Erase everything"
      onCancel={() => setConfirmingErase(false)}
      onConfirm={() => { setConfirmingErase(false); erase(); }} />
  </Page>;
}

function Removal({ label, value, danger }: { label: string; value: string; danger?: boolean }) {
  const { colors } = useTheme();
  return <View style={[styles.removal, { borderTopColor: colors.outline }]}>
    <Text style={[styles.body, { color: colors.textVariant, flex: 1 }]}>{label}</Text>
    <Text style={[styles.mono, { color: danger ? colors.error : colors.text }]}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 24 },
  warning: { alignItems: 'center', gap: 12, paddingTop: 8 },
  warningIcon: { width: 56, height: 56, borderRadius: 28, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headline: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28, letterSpacing: -0.2, textAlign: 'center' },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 10 },
  cardLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  removal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  confirm: { gap: 6 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, fontFamily: 'JetBrainsMono_500Medium', fontSize: 14, letterSpacing: 2 },
  actions: { gap: 8 },
  destructive: { minHeight: 48, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  destructiveLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  keep: { minHeight: 48, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  keepLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
});
