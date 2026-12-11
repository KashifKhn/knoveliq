import { getRandomBytesAsync } from 'expo-crypto';
import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Directory, File, Paths } from 'expo-file-system';
import { migrations } from './schema';

export class WorkspaceError extends Error {}

const KEY_REF = 'knoveliq.workspace.v1';

async function readKey(): Promise<string> {
  const stored = await getItemAsync(KEY_REF);
  if (stored !== null) {
    if (!/^[a-f0-9]{64}$/.test(stored)) throw new WorkspaceError('The workspace key is invalid.');
    return stored;
  }
  const key = Array.from(await getRandomBytesAsync(32), (byte) => byte.toString(16).padStart(2, '0')).join('');
  await setItemAsync(KEY_REF, key, { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  return key;
}

let connection: Promise<SQLiteDatabase> | undefined;

export function database(): Promise<SQLiteDatabase> {
  return connection ??= open().catch((error: unknown) => {
    connection = undefined;
    throw error;
  });
}

async function open(): Promise<SQLiteDatabase> {
  const key = await readKey();
  const db = await openDatabaseAsync('workspace.db', { useNewConnection: true });
  try {
    await db.execAsync(`PRAGMA key = "x'${key}'";`);
    if (!(await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version'))?.cipher_version) {
      throw new WorkspaceError('Encrypted storage requires a native Knoveliq build.');
    }
    await db.execAsync('PRAGMA temp_store = MEMORY; PRAGMA cipher_memory_security = ON; PRAGMA foreign_keys = ON;');
    let version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
    if (version > migrations.length) throw new WorkspaceError('This workspace requires a compatible app version.');
    for (let index = version; index < migrations.length; index++) {
      await db.execAsync(migrations[index]!);
      version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
      if (version !== index + 1) throw new WorkspaceError('The workspace could not be upgraded.');
    }
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

export async function wipeWorkspace(): Promise<void> {
  if (connection) {
    const db = await connection?.catch(() => null);
    await db?.closeAsync().catch(() => undefined);
    connection = undefined;
  }
  for (const ref of [KEY_REF, 'knoveliq.provider.key.active', 'knoveliq.lock.enabled', 'knoveliq.lock.salt', 'knoveliq.lock.hash', 'knoveliq.biometric.enabled']) {
    await deleteItemAsync(ref).catch(() => undefined);
  }
  const folder = new Directory(Paths.document, 'SQLite');
  for (const name of ['workspace.db', 'workspace.db-wal', 'workspace.db-shm']) {
    const file = new File(folder, name);
    if (file.exists) {
      try {
        file.delete();
      } catch {
        continue;
      }
    }
  }
  const models = new Directory(Paths.document, 'models');
  if (models.exists) {
    try {
      models.delete();
    } catch {
      // The workspace is already wiped; a leftover model file must not block deletion.
    }
  }
}
