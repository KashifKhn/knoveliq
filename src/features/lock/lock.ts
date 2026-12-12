import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytesAsync } from 'expo-crypto';
import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { vaultLockKeys, vaultSecretKeys } from '@/database/vault-keys';

const OPTIONS = { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY };

async function hashPin(pin: string, salt: string): Promise<string> {
  return digestStringAsync(CryptoDigestAlgorithm.SHA256, `${salt}:${pin}`);
}

export async function isLockEnabled(vaultId: string): Promise<boolean> {
  return (await getItemAsync(vaultLockKeys(vaultId).enabled)) === 'yes';
}

export async function setLockPin(vaultId: string, pin: string): Promise<void> {
  const keys = vaultLockKeys(vaultId);
  const salt = Array.from(await getRandomBytesAsync(16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const hash = await hashPin(pin, salt);
  await setItemAsync(keys.salt, salt, OPTIONS);
  await setItemAsync(keys.hash, hash, OPTIONS);
  await setItemAsync(keys.enabled, 'yes', OPTIONS);
}

export async function verifyLockPin(vaultId: string, pin: string): Promise<boolean> {
  const keys = vaultLockKeys(vaultId);
  const [salt, hash] = await Promise.all([getItemAsync(keys.salt), getItemAsync(keys.hash)]);
  if (!salt || !hash) return false;
  return (await hashPin(pin, salt)) === hash;
}

export async function disableLock(vaultId: string): Promise<void> {
  await Promise.all(vaultSecretKeys(vaultId).map((key) => deleteItemAsync(key).catch(() => undefined)));
}
