import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { bytesToUtf8, utf8ToBytes } from '@noble/ciphers/utils.js';
import { scryptAsync } from '@noble/hashes/scrypt.js';
import { bytesToHex, hexToBytes } from '@noble/hashes/utils.js';

type Random = (length: number) => Promise<Uint8Array>;

async function nativeRandom(length: number): Promise<Uint8Array> {
  const { getRandomBytesAsync } = await import('expo-crypto');
  return getRandomBytesAsync(length);
}

const MAGIC = 'knoveliq-backup-v1';
const SCRYPT_N = 2 ** 14;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

type Envelope = {
  magic: string;
  cipher: 'xchacha20poly1305';
  kdf: { name: 'scrypt'; N: number; r: number; p: number; salt: string };
  nonce: string;
  data: string;
};

export function toBase64(bytes: Uint8Array): string {
  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index]!;
    const second = bytes[index + 1];
    const third = bytes[index + 2];
    output += BASE64[first >> 2];
    output += BASE64[((first & 3) << 4) | ((second ?? 0) >> 4)];
    output += second === undefined ? '=' : BASE64[((second & 15) << 2) | ((third ?? 0) >> 6)];
    output += third === undefined ? '=' : BASE64[third & 63];
  }
  return output;
}

export function fromBase64(input: string): Uint8Array {
  const clean = input.replace(/=+$/, '');
  const output = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let index = 0;
  for (const character of clean) {
    const value = BASE64.indexOf(character);
    if (value < 0) throw new Error('Invalid backup encoding.');
    buffer = ((buffer << 6) | value) & 0xffffff;
    bits += 6;
    while (bits >= 8) {
      bits -= 8;
      output[index++] = (buffer >> bits) & 0xff;
    }
  }
  return output.subarray(0, index);
}

export async function encryptBackup(plaintext: string, passphrase: string, random: Random = nativeRandom): Promise<string> {
  const salt = await random(16);
  const nonce = await random(24);
  const key = await scryptAsync(passphrase, salt, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, dkLen: 32 });
  const data = xchacha20poly1305(key, nonce).encrypt(utf8ToBytes(plaintext));
  const envelope: Envelope = {
    magic: MAGIC,
    cipher: 'xchacha20poly1305',
    kdf: { name: 'scrypt', N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, salt: bytesToHex(salt) },
    nonce: bytesToHex(nonce),
    data: toBase64(data),
  };
  return JSON.stringify(envelope);
}

export async function decryptBackup(serialized: string, passphrase: string): Promise<string> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error('This is not a Knoveliq backup file.');
  }
  if (!isEnvelope(parsed)) throw new Error('This is not a Knoveliq backup file.');
  const key = await scryptAsync(passphrase, hexToBytes(parsed.kdf.salt), {
    N: parsed.kdf.N,
    r: parsed.kdf.r,
    p: parsed.kdf.p,
    dkLen: 32,
  });
  try {
    return bytesToUtf8(xchacha20poly1305(key, hexToBytes(parsed.nonce)).decrypt(fromBase64(parsed.data)));
  } catch {
    throw new Error('The passphrase is wrong or the backup is damaged.');
  }
}

function isHex(value: unknown, length: number): boolean {
  return typeof value === 'string' && value.length === length && /^[a-f0-9]+$/i.test(value);
}

function isEnvelope(value: unknown): value is Envelope {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  if (candidate.magic !== MAGIC || candidate.cipher !== 'xchacha20poly1305') return false;
  if (!isHex(candidate.nonce, 48) || typeof candidate.data !== 'string') return false;
  const kdf = candidate.kdf;
  if (typeof kdf !== 'object' || kdf === null) return false;
  const parameters = kdf as Record<string, unknown>;
  return parameters.name === 'scrypt'
    && isHex(parameters.salt, 32)
    && typeof parameters.N === 'number' && Number.isInteger(parameters.N) && parameters.N >= 2 ** 12 && parameters.N <= 2 ** 16 && (parameters.N & (parameters.N - 1)) === 0
    && typeof parameters.r === 'number' && Number.isInteger(parameters.r) && parameters.r >= 1 && parameters.r <= 8
    && typeof parameters.p === 'number' && Number.isInteger(parameters.p) && parameters.p >= 1 && parameters.p <= 2;
}
