import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { vaultThrottleKey } from '@/database/vault-keys';
import { EMPTY_THROTTLE, type Throttle } from './throttle';

const OPTIONS = { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export async function loadThrottle(vaultId: string): Promise<Throttle> {
  try {
    const raw = await getItemAsync(vaultThrottleKey(vaultId));
    if (!raw) return { ...EMPTY_THROTTLE };
    const parsed = JSON.parse(raw) as Partial<Throttle>;
    if (typeof parsed.failures !== 'number' || typeof parsed.blockedUntil !== 'number') return { ...EMPTY_THROTTLE };
    return { failures: parsed.failures, blockedUntil: parsed.blockedUntil };
  } catch {
    return { ...EMPTY_THROTTLE };
  }
}

export async function saveThrottle(vaultId: string, throttle: Throttle): Promise<void> {
  await setItemAsync(vaultThrottleKey(vaultId), JSON.stringify(throttle), OPTIONS).catch(() => undefined);
}

export async function clearThrottle(vaultId: string): Promise<void> {
  await deleteItemAsync(vaultThrottleKey(vaultId)).catch(() => undefined);
}
