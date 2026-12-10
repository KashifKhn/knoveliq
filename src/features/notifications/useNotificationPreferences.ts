import { useCallback, useEffect, useState } from 'react';
import {
  loadNotificationPreferences,
  saveNotificationPreference,
  NOTIFICATION_DEFAULTS,
  type NotificationPreferenceKey,
  type NotificationPreferences,
} from './preferences';

export type { NotificationPreferenceKey, NotificationPreferences } from './preferences';

export function useNotificationPreferences() {
  const [values, setValues] = useState<NotificationPreferences>(NOTIFICATION_DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void loadNotificationPreferences().then((stored) => {
      if (active) setValues(stored);
    }).catch(() => undefined).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);

  const setValue = useCallback(async (key: NotificationPreferenceKey, value: boolean) => {
    setValues((current) => ({ ...current, [key]: value }));
    await saveNotificationPreference(key, value).catch(() => undefined);
  }, []);

  return { values, setValue, ready };
}
