import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Dialog, Field, Notice, NoticeDialog, Page } from '@/components/atelier';
import { DetailHeader, Icon, SettingsRow, Tag } from '@/components/shell';
import { useWorkspace } from '@/features/workspace/state';
import { BACKUP_RESTORE_ENABLED } from '@/pilot';
import { clearChatConsents } from '@/privacy/chat-consent';
import { revokeApproval } from '@/privacy/gateway';
import { workspace } from '@/database/workspace';
import { collectBackup, restoreBackup, type BackupData } from '@/features/backup/backup';
import { decryptBackup, encryptBackup } from '@/features/backup/crypto';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';
import { shareAsync } from 'expo-sharing';
import { discardCachedFile } from '@/features/media-cache';
import { beginHeavyWork, endHeavyWork } from '@/resources/activity';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

const MAX_BACKUP_BYTES = 64 * 1024 * 1024;

export default function BackupExport() {
  const router = useRouter();
  const { colors } = useTheme();
  const { load } = useWorkspace();
  const [mode, setMode] = useState<'backup' | 'restore' | null>(null);
  const [pass, setPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [backupText, setBackupText] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmingRestore, setConfirmingRestore] = useState(false);
  const [restoredNotice, setRestoredNotice] = useState<string | null>(null);
  const [lastBackup, setLastBackup] = useState<{ name: string; envelope: string } | null>(null);

  function openBackup() {
    setMode('backup');
    setPass('');
    setConfirmPass('');
    setMessage(null);
    setError(false);
  }

  async function createBackup() {
    if (pass.length < 8) { setError(true); setMessage('Use a passphrase of at least 8 characters.'); return; }
    if (pass !== confirmPass) { setError(true); setMessage('The passphrases do not match.'); return; }
    setBusy(true);
    setError(false);
    setMessage(null);
    beginHeavyWork();
    try {
      const data = await collectBackup();
      const envelope = await encryptBackup(JSON.stringify(data), pass);
      const fileName = `knoveliq-backup-${Date.now()}.knoveliq`;
      setLastBackup({ name: fileName, envelope });
      const file = new File(Paths.cache, fileName);
      await file.write(envelope);
      try {
        await shareAsync(file.uri, { mimeType: 'application/octet-stream' });
      } finally {
        discardCachedFile(file.uri);
      }
      setMode(null);
      setPass('');
      setConfirmPass('');
      setMessage(`Encrypted backup created with ${formatCount(data.tables.documents.length, 'document')} and ${formatCount(data.tables.chats.length, 'chat')}. Keep the passphrase safe.`);
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof Error ? failure.message : 'The backup could not be created.');
    } finally {
      setBusy(false);
      endHeavyWork();
    }
  }

  async function chooseRestoreFile() {
    if (!BACKUP_RESTORE_ENABLED) return;
    setMessage(null);
    setError(false);
    try {
      const response = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (response.canceled) return;
      const asset = response.assets[0];
      if (!asset) { setError(true); setMessage('No backup file was returned.'); return; }
      const file = new File(asset.uri);
      try {
        if ((file.size ?? 0) > MAX_BACKUP_BYTES) {
          setError(true);
          setMessage('Choose a backup smaller than 64 MB.');
          return;
        }
        setBackupText(await file.text());
      } finally {
        discardCachedFile(asset.uri);
      }
      setMode('restore');
      setPass('');
      setConfirmPass('');
    } catch {
      setError(true);
      setMessage('Could not read the selected backup file.');
    }
  }

  async function doRestore() {
    if (!BACKUP_RESTORE_ENABLED || !backupText) return;
    setBusy(true);
    setError(false);
    setMessage(null);
    beginHeavyWork();
    try {
      const plaintext = await decryptBackup(backupText, pass);
      const parsed = JSON.parse(plaintext) as BackupData;
      clearChatConsents();
      revokeApproval();
      const summary = await restoreBackup(parsed);
      await load();
      setMode(null);
      setBackupText(null);
      setPass('');
      const studyItems = summary.notes + summary.prompts + summary.cards + summary.quiz;
      const restored = `Restored ${formatCount(summary.documents, 'document')}, ${formatCount(summary.chats, 'chat')} and ${formatCount(studyItems, 'study item')}.`;
      setMessage(restored);
      setRestoredNotice(restored);
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof Error ? failure.message : 'The backup could not be restored.');
    } finally {
      setBusy(false);
      endHeavyWork();
    }
  }

  async function saveBackupCopy() {
    if (!lastBackup) return;
    setError(false);
    setMessage(null);
    try {
      const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!permission.granted) {
        setMessage('No folder was selected. The backup was not saved.');
        return;
      }
      const uri = await FileSystem.StorageAccessFramework.createFileAsync(
        permission.directoryUri,
        lastBackup.name,
        'application/octet-stream',
      );
      await FileSystem.StorageAccessFramework.writeAsStringAsync(uri, lastBackup.envelope, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      setMessage(`Backup saved as ${lastBackup.name}.`);
    } catch {
      setError(true);
      setMessage('The backup could not be saved to the selected folder.');
    }
  }

  function confirmRestore() {
    setConfirmingRestore(true);
  }

  async function exportMarkdown() {
    setMessage(null);
    setError(false);
    beginHeavyWork();
    try {
      const chats = await workspace.chats.exportAll();
      const blocks: string[] = ['# Knoveliq chats', ''];
      for (const chat of chats) {
        const messages = await workspace.chats.messages(chat.id).catch(() => []);
        blocks.push(`## ${chat.title}`, '');
        for (const message of messages) {
          const speaker = message.role === 'user' ? 'You' : 'Knoveliq';
          blocks.push(`**${speaker}:** ${message.content}`, '');
        }
      }
      const file = new File(Paths.cache, `knoveliq-chats-${Date.now()}.md`);
      await file.write(blocks.join('\n'));
      try {
        await shareAsync(file.uri, { mimeType: 'text/markdown' });
      } finally {
        discardCachedFile(file.uri);
      }
    } catch {
      setError(true);
      setMessage('The Markdown export could not be created.');
    } finally {
      endHeavyWork();
    }
  }

  async function exportJson() {
    setMessage(null);
    setError(false);
    beginHeavyWork();
    try {
      const [counts, chats, documents] = await Promise.all([
        workspace.stats.storage(),
        workspace.chats.exportAll(),
        workspace.documents.exportAll(),
      ]);
      const messages = await Promise.all(chats.map((chat) => workspace.chats.messages(chat.id)));
      const payload = {
        exportedAt: new Date().toISOString(),
        app: 'Knoveliq',
        documents,
        chats: chats.map((chat, index) => ({ ...chat, messages: messages[index] })),
        counts,
      };
      const file = new File(Paths.cache, `knoveliq-export-${Date.now()}.json`);
      await file.write(JSON.stringify(payload, null, 2));
      try {
        await shareAsync(file.uri, { mimeType: 'application/json' });
      } finally {
        discardCachedFile(file.uri);
      }
    } catch {
      setError(true);
      setMessage('The workspace export could not be created.');
    } finally {
      endHeavyWork();
    }
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Backup &amp; Export" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />

    <View style={[styles.heroCard, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <View style={styles.heroTop}>
        <View style={styles.heroTitle}>
          <Icon name="shield-lock-outline" size={22} color={colors.sealed} />
          <Text style={[styles.cardTitle, { color: colors.text }]}>Encrypted archive</Text>
        </View>
        <Tag label="XChaCha20-Poly1305" />
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Package your documents, revision history, collections, chats, memories, personas and study items into a passphrase-locked .knoveliq file.
      </Text>
      <Button label={busy && mode === 'backup' ? 'Working…' : 'Create encrypted backup'} disabled={busy} onPress={openBackup} />
    </View>

    {message && <Notice error={error} message={message} />}
    {lastBackup && <Button quiet label="Save backup to Downloads" onPress={() => void saveBackupCopy()} />}

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Restore &amp; portable export</Text>
      {!BACKUP_RESTORE_ENABLED && <Notice message="In-place restore is disabled in this build. Export remains available." />}
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        {BACKUP_RESTORE_ENABLED && <SettingsRow label="Restore from backup" description="Import a .knoveliq archive" onPress={() => void chooseRestoreFile()} />}
        <SettingsRow label="Export chats as Markdown" description="Plain text notes with citations" onPress={() => void exportMarkdown()} />
        <SettingsRow label="Export workspace JSON" description="Documents, chats and message text" onPress={() => void exportJson()} last />
      </View>
    </View>

    <Dialog visible={mode !== null} title={mode === 'restore' ? 'Restore backup' : 'Encrypted backup'}
      onClose={() => { setMode(null); setBackupText(null); }}>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        {mode === 'restore'
          ? 'Enter the passphrase used to create this backup.'
          : 'Choose a passphrase. It is never stored; without it the backup cannot be opened.'}
      </Text>
      <Field label="Passphrase" value={pass} onChangeText={setPass} secure placeholder="At least 8 characters" />
      {mode === 'backup' && <Field label="Confirm passphrase" value={confirmPass} onChangeText={setConfirmPass} secure placeholder="Repeat passphrase" />}
      {message && mode !== null && <Notice error={error} message={message} />}
      <Button label={busy ? 'Working…' : mode === 'restore' ? 'Restore' : 'Create backup'}
        disabled={busy || pass.length === 0}
        onPress={mode === 'restore' ? confirmRestore : () => void createBackup()} />
      <Button quiet label="Cancel" onPress={() => { setMode(null); setBackupText(null); }} />
    </Dialog>

    <ConfirmDialog visible={confirmingRestore}
      title="Replace current content?"
      message="Restoring replaces your current documents, revision history, chats, memories, personas, bookmarks and study items. Installed models and provider settings are kept."
      confirmLabel="Restore"
      onCancel={() => setConfirmingRestore(false)}
      onConfirm={() => { setConfirmingRestore(false); void doRestore(); }} />

    <NoticeDialog visible={restoredNotice !== null}
      title="Backup restored"
      message={restoredNotice ?? ''}
      onClose={() => { setRestoredNotice(null); router.replace('/'); }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 24 },
  heroCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
});
