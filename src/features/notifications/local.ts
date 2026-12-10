import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { loadNotificationPreferences, type NotificationPreferences } from './preferences';

const CHANNEL_ID = 'knoveliq-alerts';
const MODEL_QUOTA_BYTES = 10 * 1024 * 1024 * 1024;
const MARKER = 'knoveliq';

let configured = false;

export async function initializeLocalNotifications(): Promise<void> {
  if (configured) return;
  configured = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Knoveliq alerts',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

async function permissionGranted(): Promise<boolean> {
  const permission = await Notifications.getPermissionsAsync().catch(() => null);
  return permission?.granted ?? false;
}

export async function requestNotificationPermission(): Promise<boolean> {
  await initializeLocalNotifications();
  const current = await Notifications.getPermissionsAsync().catch(() => null);
  if (current?.granted) return true;
  if (current?.canAskAgain === false) return false;
  const next = await Notifications.requestPermissionsAsync().catch(() => null);
  return next?.granted ?? false;
}

function isOwnNotification(notification: Notifications.NotificationRequest): boolean {
  const data = notification.content.data;
  return Boolean(data && typeof data === 'object' && (data as Record<string, unknown>)[MARKER] === true);
}

function scheduledContent(kind: 'backup' | 'study', hidePreviews: boolean) {
  if (hidePreviews) {
    return {
      title: 'Knoveliq',
      body: kind === 'backup'
        ? 'Open Knoveliq to review your encrypted backup reminder.'
        : 'Open Knoveliq to review your study reminder.',
    };
  }
  return kind === 'backup'
    ? { title: 'Encrypted backup reminder', body: 'Monthly prompt to export your local vault.' }
    : { title: 'Study review', body: 'A few flashcards are due this evening.' };
}

export async function syncScheduledNotifications(values?: NotificationPreferences): Promise<void> {
  try {
    await initializeLocalNotifications();
    const preferences = values ?? await loadNotificationPreferences();
    const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
    await Promise.all(scheduled.filter(isOwnNotification).map((notification) =>
      Notifications.cancelScheduledNotificationAsync(notification.identifier).catch(() => undefined)));
    if (!(await permissionGranted())) return;

    if (preferences.backupReminder) {
      await Notifications.scheduleNotificationAsync({
        content: { ...scheduledContent('backup', preferences.hidePreviews), data: { [MARKER]: true, kind: 'backup' } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
          day: 1,
          hour: 9,
          minute: 0,
          channelId: CHANNEL_ID,
        },
      });
    }

    if (preferences.studyCadence) {
      await Notifications.scheduleNotificationAsync({
        content: { ...scheduledContent('study', preferences.hidePreviews), data: { [MARKER]: true, kind: 'study' } },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DAILY,
          hour: 19,
          minute: 0,
          channelId: CHANNEL_ID,
        },
      });
    }
  } catch {
    return;
  }
}

export async function syncScheduledNotificationsFromPreferences(): Promise<void> {
  await syncScheduledNotifications();
}

async function post(content: { title: string; body: string }, kind: string): Promise<void> {
  try {
    await initializeLocalNotifications();
    if (!(await permissionGranted())) return;
    await Notifications.scheduleNotificationAsync({
      content: { ...content, data: { [MARKER]: true, kind } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        channelId: CHANNEL_ID,
      },
    });
  } catch {
    return;
  }
}

export async function notifyModelDownloaded(modelName: string): Promise<void> {
  const preferences = await loadNotificationPreferences().catch(() => null);
  if (!preferences?.modelDownloads) return;
  await post(preferences.hidePreviews
    ? { title: 'Knoveliq', body: 'A model finished downloading and passed verification.' }
    : { title: 'Model download complete', body: `${modelName} is installed and verified.` }, 'model');
}

export async function notifyStorageThreshold(input: { beforeBytes: number; afterBytes: number }): Promise<void> {
  const preferences = await loadNotificationPreferences().catch(() => null);
  if (!preferences?.storageWarning) return;
  const threshold = MODEL_QUOTA_BYTES * 0.8;
  if (!(input.beforeBytes <= threshold && input.afterBytes > threshold)) return;
  await post(preferences.hidePreviews
    ? { title: 'Knoveliq', body: 'Local model storage passed 80% of its quota.' }
    : { title: 'Storage threshold warning', body: 'Local models now exceed 80% of the 10 GB model quota.' }, 'storage');
}

export async function notifyIndexingFinished(documentName: string): Promise<void> {
  const preferences = await loadNotificationPreferences().catch(() => null);
  if (!preferences?.indexingFinished) return;
  await post(preferences.hidePreviews
    ? { title: 'Knoveliq', body: 'A document finished indexing and is ready to search.' }
    : { title: 'Indexing finished', body: `${documentName} is indexed and ready to search.` }, 'indexing');
}
