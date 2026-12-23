import { isLegacyHash, isScryptHash } from './hash-format.ts';

export type LockCredential = { salt: string; hash: string };

const SALT = /^[a-f0-9]{32}$/;

export function formatCredential(credential: LockCredential): string {
  return `v1:${credential.salt}:${credential.hash}`;
}

export function parseCredential(value: string | null | undefined): LockCredential | null {
  if (!value) return null;
  const parts = value.split(':');
  if (parts.length !== 3 || parts[0] !== 'v1') return null;
  const [, salt, hash] = parts;
  if (!salt || !hash || !SALT.test(salt)) return null;
  if (!isScryptHash(hash) && !isLegacyHash(hash)) return null;
  return { salt, hash };
}
