import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, SettingsRow, Toggle } from '@/components/shell';
import { anyNotificationEnabled } from '@/features/notifications/preferences';
import { requestNotificationPermission, syncScheduledNotifications } from '@/features/notifications/local';
import { useNotificationPreferences, type NotificationPreferenceKey } from '@/features/notifications/useNotificationPreferences';
import { useTheme } from '@/theme';

export default function Notifications() {
  const router = useRouter();
  const { colors } = useTheme();
  const { values, setValue, ready } = useNotificationPreferences();
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!ready) return;
    void (async () => {
      if (anyNotificationEnabled(values)) {
        setBlocked(!(await requestNotificationPermission()));
      }
      await syncScheduledNotifications(values);
    })();
  }, [ready]);

  async function toggle(key: NotificationPreferenceKey, value: boolean) {
    await setValue(key, value);
    const next = { ...values, [key]: value };
    if (value) setBlocked(!(await requestNotificationPermission()));
    await syncScheduledNotifications(next);
    if (!anyNotificationEnabled(next)) setBlocked(false);
  }

  const row = (key: NotificationPreferenceKey, label: string, description: string, last = false) =>
    <SettingsRow key={key} label={label} description={description} last={last}
      accessory={<Toggle label={label} value={values[key]} disabled={!ready} onChange={(value) => void toggle(key, value)} />} />;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Notifications" onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />

    {blocked && anyNotificationEnabled(values) && <Notice message="Notifications are blocked in Android settings. Allow Knoveliq notifications to receive these alerts." />}

    <View style={[styles.notice, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Icon name="bell-outline" size={20} color={colors.accent} />
      <View style={styles.noticeText}>
        <Text style={[styles.noticeTitle, { color: colors.text }]}>On-device alerts only</Text>
        <Text style={[styles.body, { color: colors.textVariant }]}>
          Knoveliq never uses remote push servers. All notifications are scheduled locally on your Android device and never include document content on the lock screen.
        </Text>
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Workspace &amp; models</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        {row('modelDownloads', 'Model download complete', 'Alert when a GGUF file finishes SHA-256 verification')}
        {row('indexingFinished', 'Indexing finished', 'Notify after large PDF or OCR batch indexing')}
        {row('storageWarning', 'Storage threshold warning', 'Warn when local models exceed 80% of quota', true)}
      </View>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Study &amp; backups</Text>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        {row('backupReminder', 'Encrypted backup reminder', 'Monthly prompt to export your local vault')}
        {row('studyCadence', 'Study review cadence', 'Quiet evening nudge for due flashcards', true)}
      </View>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      {row('hidePreviews', 'Hide previews on lock screen', 'Show generic status only, never titles', true)}
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  noticeText: { flex: 1, minWidth: 0, gap: 6 },
  noticeTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
});
