import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytesAsync } from 'expo-crypto';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { vaultLockKeys, vaultSecretKeys } from '@/database/vault-keys';
import { isLegacyHash, isScryptHash, SCRYPT_PREFIX } from './hash-format';
import { clearThrottle } from './throttle-store';

const OPTIONS = { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const SCRYPT = { N: 2 ** 13, r: 8, p: 1, dkLen: 32 };

async function hashPin(pin: string, salt: string): Promise<string> {
  const key = await scryptAsync(pin, salt, SCRYPT);
  return `${SCRYPT_PREFIX}${bytesToHex(key)}`;
}

async function hashPinLegacy(pin: string, salt: string): Promise<string> {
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
  await clearThrottle(vaultId);
}

export async function verifyLockPin(vaultId: string, pin: string): Promise<boolean> {
  const keys = vaultLockKeys(vaultId);
  const [salt, hash] = await Promise.all([getItemAsync(keys.salt), getItemAsync(keys.hash)]);
  if (!salt || !hash) return false;
  if (isScryptHash(hash)) return (await hashPin(pin, salt)) === hash;
  if (isLegacyHash(hash) && (await hashPinLegacy(pin, salt)) === hash) {
    await setItemAsync(keys.hash, await hashPin(pin, salt), OPTIONS).catch(() => undefined);
    return true;
  }
  return false;
}

export async function disableLock(vaultId: string): Promise<void> {
  await Promise.all(vaultSecretKeys(vaultId).map((key) => deleteItemAsync(key).catch(() => undefined)));
}
