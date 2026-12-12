import { workspace } from '@/database/workspace';

export type NotificationPreferenceKey =
  | 'modelDownloads'
  | 'indexingFinished'
  | 'storageWarning'
  | 'backupReminder'
  | 'studyCadence'
  | 'hidePreviews';

export type NotificationPreferences = Record<NotificationPreferenceKey, boolean>;

export const NOTIFICATION_DEFAULTS: NotificationPreferences = {
  modelDownloads: true,
  indexingFinished: true,
  storageWarning: false,
  backupReminder: true,
  studyCadence: false,
  hidePreviews: true,
};

const KEYS: Record<NotificationPreferenceKey, string> = {
  modelDownloads: 'notifications.model-downloads',
  indexingFinished: 'notifications.indexing-finished',
  storageWarning: 'notifications.storage-warning',
  backupReminder: 'notifications.backup-reminder',
  studyCadence: 'notifications.study-cadence',
  hidePreviews: 'notifications.hide-previews',
};

export async function loadNotificationPreferences(): Promise<NotificationPreferences> {
  const stored = await workspace.preferences();
  const values = { ...NOTIFICATION_DEFAULTS };
  for (const key of Object.keys(KEYS) as NotificationPreferenceKey[]) {
    const value = stored.get(KEYS[key]);
    if (value === 'yes') values[key] = true;
    else if (value === 'no') values[key] = false;
  }
  return values;
}

export async function saveNotificationPreference(key: NotificationPreferenceKey, value: boolean): Promise<void> {
  await workspace.savePreference(KEYS[key], value ? 'yes' : 'no');
}

export function anyNotificationEnabled(values: NotificationPreferences): boolean {
  return Object.entries(values).some(([key, value]) => key !== 'hidePreviews' && value);
}
