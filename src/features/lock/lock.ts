import { CryptoDigestAlgorithm, digestStringAsync, getRandomBytesAsync } from 'expo-crypto';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { vaultLockKeys, vaultSecretKeys } from '@/database/vault-keys';
import { formatCredential, parseCredential } from './credential';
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

async function verifyHash(pin: string, salt: string, hash: string): Promise<{ ok: boolean; upgradedHash?: string }> {
  if (isScryptHash(hash)) return { ok: (await hashPin(pin, salt)) === hash };
  if (isLegacyHash(hash) && (await hashPinLegacy(pin, salt)) === hash) {
    return { ok: true, upgradedHash: await hashPin(pin, salt) };
  }
  return { ok: false };
}

export async function isLockEnabled(vaultId: string): Promise<boolean> {
  return (await getItemAsync(vaultLockKeys(vaultId).enabled)) === 'yes';
}

export async function setLockPin(vaultId: string, pin: string): Promise<void> {
  const keys = vaultLockKeys(vaultId);
  const salt = Array.from(await getRandomBytesAsync(16), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const hash = await hashPin(pin, salt);
  const credential = formatCredential({ salt, hash });
  const previous = await getItemAsync(keys.credential).catch(() => null);
  await setItemAsync(keys.credential, credential, OPTIONS);
  try {
    await setItemAsync(keys.enabled, 'yes', OPTIONS);
  } catch (error) {
    if (previous !== null) await setItemAsync(keys.credential, previous, OPTIONS).catch(() => undefined);
    else await deleteItemAsync(keys.credential).catch(() => undefined);
    throw error;
  }
  await Promise.all([
    deleteItemAsync(keys.salt).catch(() => undefined),
    deleteItemAsync(keys.hash).catch(() => undefined),
  ]);
  await clearThrottle(vaultId);
}

export async function verifyLockPin(vaultId: string, pin: string): Promise<boolean> {
  const keys = vaultLockKeys(vaultId);
  const credential = parseCredential(await getItemAsync(keys.credential));
  if (credential) {
    const result = await verifyHash(pin, credential.salt, credential.hash);
    if (result.ok && result.upgradedHash) {
      await setItemAsync(keys.credential, formatCredential({ salt: credential.salt, hash: result.upgradedHash }), OPTIONS).catch(() => undefined);
    }
    return result.ok;
  }
  const [salt, hash] = await Promise.all([getItemAsync(keys.salt), getItemAsync(keys.hash)]);
  if (!salt || !hash) return false;
  const result = await verifyHash(pin, salt, hash);
  if (!result.ok) return false;
  await setItemAsync(keys.credential, formatCredential({ salt, hash: result.upgradedHash ?? hash }), OPTIONS).catch(() => undefined);
  await Promise.all([
    deleteItemAsync(keys.salt).catch(() => undefined),
    deleteItemAsync(keys.hash).catch(() => undefined),
  ]);
  return true;
}

export async function disableLock(vaultId: string): Promise<void> {
  const keys = vaultLockKeys(vaultId);
  await deleteItemAsync(keys.enabled);
  const remaining = vaultSecretKeys(vaultId).filter((key) => key !== keys.enabled);
  await Promise.all(remaining.map((key) => deleteItemAsync(key).catch(() => undefined)));
}
