import { getRandomBytesAsync } from 'expo-crypto';
import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { Directory, File, Paths } from 'expo-file-system';
import { migrations } from './schema';
import { decideKey } from './key-policy';
import { bumpVaultEpoch } from './vault-epoch';
import { activeVault, clearVaults, createVault, deleteVault, switchVault, type VaultMeta } from './vaults';
import { vectorEngineStatus } from './vectors';

export class WorkspaceError extends Error {}

function databaseFile(dbFile: string): File {
  return new File(new Directory(Paths.document, 'SQLite'), dbFile);
}

async function readKey(ref: string, databaseExists: boolean): Promise<string> {
  const stored = await getItemAsync(ref);
  const decision = decideKey(stored, databaseExists);
  if (decision === 'use') return stored!;
  if (decision === 'invalid') throw new WorkspaceError('The workspace key is invalid.');
  if (decision === 'missing') {
    throw new WorkspaceError('The workspace key is missing. Restore a backup or reset this workspace.');
  }
  const key = Array.from(await getRandomBytesAsync(32), (byte) => byte.toString(16).padStart(2, '0')).join('');
  await setItemAsync(ref, key, { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY });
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
  const meta = await activeVault();
  const file = databaseFile(meta.dbFile);
  const storedKey = await getItemAsync(meta.keyRef);
  if (storedKey !== null && !file.exists) {
    throw new WorkspaceError('The workspace database is missing. Restore a backup or reset this workspace.');
  }
  const key = await readKey(meta.keyRef, file.exists);
  const db = await openDatabaseAsync(meta.dbFile, { useNewConnection: true });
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
    await vectorEngineStatus(db);
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

export async function closeWorkspace(): Promise<void> {
  if (!connection) return;
  const db = await connection.catch(() => null);
  connection = undefined;
  bumpVaultEpoch();
  await db?.closeAsync().catch(() => undefined);
}

export async function createWorkspaceVault(name: string, icon: string): Promise<VaultMeta> {
  return createVault(name, icon);
}

export async function switchWorkspaceVault(id: string): Promise<void> {
  await closeWorkspace();
  await switchVault(id);
}

export async function removeWorkspaceVault(id: string): Promise<void> {
  const active = await activeVault();
  if (active.id === id) await closeWorkspace();
  await deleteVault(id);
}

export async function wipeWorkspace(): Promise<void> {
  await closeWorkspace();
  const failures: string[] = [];
  try {
    await clearVaults();
  } catch (error) {
    failures.push(error instanceof Error ? error.message : 'vault registry');
  }
  for (const ref of ['knoveliq.workspace.v1', 'knoveliq.provider.key.active', 'knoveliq.lock.enabled', 'knoveliq.lock.credential', 'knoveliq.lock.salt', 'knoveliq.lock.hash', 'knoveliq.biometric.enabled']) {
    try {
      await deleteItemAsync(ref);
    } catch {
      failures.push(ref);
    }
  }
  const folder = new Directory(Paths.document, 'SQLite');
  for (const name of ['workspace.db', 'workspace.db-wal', 'workspace.db-shm']) {
    const file = new File(folder, name);
    if (!file.exists) continue;
    try {
      file.delete();
    } catch {
      failures.push(name);
    }
  }
  const models = new Directory(Paths.document, 'models');
  if (models.exists) {
    try {
      models.delete();
    } catch {
      failures.push('models');
    }
  }
  const cache = new Directory(Paths.cache);
  if (cache.exists) {
    try {
      for (const entry of cache.list()) {
        try {
          entry.delete();
        } catch {
          failures.push(entry.name || 'cache');
        }
      }
    } catch {
      failures.push('cache');
    }
  }
  if (failures.length > 0) {
    throw new WorkspaceError('Some local data could not be erased. Try again.');
  }
}
