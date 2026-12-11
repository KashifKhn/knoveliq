import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytesAsync } from 'expo-crypto';
import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';

const ENABLED = 'knoveliq.lock.enabled';
const SALT = 'knoveliq.lock.salt';
const HASH = 'knoveliq.lock.hash';
const OPTIONS = { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY };

async function hashPin(pin: string, salt: string): Promise<string> {
  return digestStringAsync(CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function isLockEnabled(): Promise<boolean> {
  return (await getItemAsync(ENABLED)) === 'yes';
}

export async function setLockPin(pin: string): Promise<void> {
  const salt = Array.from(await getRandomBytesAsync(16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const hash = await hashPin(pin, salt);
  await setItemAsync(SALT, salt, OPTIONS);
  await setItemAsync(HASH, hash, OPTIONS);
  await setItemAsync(ENABLED, 'yes', OPTIONS);
}

export async function verifyLockPin(pin: string): Promise<boolean> {
  const [salt, hash] = await Promise.all([getItemAsync(SALT), getItemAsync(HASH)]);
  if (!salt || !hash) return false;
  return (await hashPin(pin, salt)) === hash;
}

export async function disableLock(): Promise<void> {
  await Promise.all([ENABLED, SALT, HASH, 'knoveliq.biometric.enabled'].map((key) => deleteItemAsync(key).catch(() => undefined)));
}
