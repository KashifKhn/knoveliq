export const SCRYPT_PREFIX = 'scrypt$';

export function isScryptHash(value: string): boolean {
  return value.startsWith(SCRYPT_PREFIX) && /^[a-f0-9]{64}$/.test(value.slice(SCRYPT_PREFIX.length));
}

export function isLegacyHash(value: string): boolean {
  return /^[a-f0-9]{64}$/.test(value);
}
