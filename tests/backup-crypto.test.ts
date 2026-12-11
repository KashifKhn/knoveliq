import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decryptBackup, encryptBackup, fromBase64, toBase64 } from '../src/features/backup/crypto.ts';

const deterministic = async (length: number) => Uint8Array.from({ length }, (_, index) => (index * 7 + 3) & 0xff);

test('base64 round-trips binary data', () => {
  for (let length = 0; length < 40; length++) {
    const bytes = Uint8Array.from({ length }, (_, index) => (index * 31 + length) & 0xff);
    assert.deepEqual([...fromBase64(toBase64(bytes))], [...bytes]);
  }
});

test('encrypted backups round-trip with the right passphrase', async () => {
  const plaintext = JSON.stringify({ magic: 'knoveliq-content-v1', value: 'Café — 日本語' });
  const envelope = await encryptBackup(plaintext, 'correct horse battery staple', deterministic);
  assert.equal((JSON.parse(envelope) as { magic: string }).magic, 'knoveliq-backup-v1');
  assert.equal(await decryptBackup(envelope, 'correct horse battery staple'), plaintext);
});

test('wrong passphrase and tampering are rejected', async () => {
  const envelope = await encryptBackup('secret content', 'passphrase-123', deterministic);
  await assert.rejects(() => decryptBackup(envelope, 'wrong-passphrase-1'));
  const parsed = JSON.parse(envelope) as { data: string };
  parsed.data = `${parsed.data.slice(0, -4)}AAAA`;
  await assert.rejects(() => decryptBackup(JSON.stringify(parsed), 'passphrase-123'));
});

test('non-backup input is rejected', async () => {
  await assert.rejects(() => decryptBackup('not json', 'passphrase-123'));
  await assert.rejects(() => decryptBackup('{"magic":"other"}', 'passphrase-123'));
});

test('oversized or malformed KDF parameters are rejected before deriving a key', async () => {
  const original = JSON.parse(await encryptBackup('content', 'passphrase-123', deterministic)) as {
    nonce: string;
    data: string;
    kdf: { name: string; salt: string; N: number; r: number; p: number };
  };

  const greedy = structuredClone(original);
  greedy.kdf.N = 2 ** 18;
  await assert.rejects(() => decryptBackup(JSON.stringify(greedy), 'passphrase-123'));

  const badSalt = structuredClone(original);
  badSalt.kdf.salt = 'ab';
  await assert.rejects(() => decryptBackup(JSON.stringify(badSalt), 'passphrase-123'));

  const badNonce = structuredClone(original);
  badNonce.nonce = '00';
  await assert.rejects(() => decryptBackup(JSON.stringify(badNonce), 'passphrase-123'));
});
