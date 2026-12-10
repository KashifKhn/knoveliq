import { useCallback, useEffect, useState } from 'react';
import { workspace } from '@/database/workspace';

export type NotificationPreferenceKey =
  | 'modelDownloads'
  | 'indexingFinished'
  | 'storageWarning'
  | 'backupReminder'
  | 'studyCadence'
  | 'hidePreviews';

export type NotificationPreferences = Record<NotificationPreferenceKey, boolean>;

const DEFAULTS: NotificationPreferences = {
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

export function useNotificationPreferences() {
  const [values, setValues] = useState<NotificationPreferences>(DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void workspace.preferences().then((stored) => {
      if (!active) return;
      setValues((current) => {
        const next = { ...current };
        for (const key of Object.keys(KEYS) as NotificationPreferenceKey[]) {
          const value = stored.get(KEYS[key]);
          if (value === 'yes') next[key] = true;
          else if (value === 'no') next[key] = false;
        }
        return next;
      });
    }).catch(() => undefined).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);

  const setValue = useCallback(async (key: NotificationPreferenceKey, value: boolean) => {
    setValues((current) => ({ ...current, [key]: value }));
    await workspace.savePreference(KEYS[key], value ? 'yes' : 'no').catch(() => undefined);
  }, []);

  return { values, setValue, ready };
}
