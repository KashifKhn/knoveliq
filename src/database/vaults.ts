import { getRandomBytesAsync } from 'expo-crypto';
import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { Directory, File, Paths } from 'expo-file-system';
import { vaultSecretKeys } from './vault-keys';
import {
  activeVault as pickActive,
  addVault,
  activateVault,
  defaultRegistry,
  isRegistry,
  LEGACY_PROVIDER_KEY_REF,
  LEGACY_VAULT_ID,
  providerKeyRef,
  removeVault,
  renameVault as renameIn,
  type VaultMeta,
  type VaultRegistry,
} from './vault-registry';

const REGISTRY_KEY = 'knoveliq.vaults.v1';
const OPTIONS = { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export class VaultError extends Error {}

async function readRegistry(): Promise<VaultRegistry | null> {
  const raw = await getItemAsync(REGISTRY_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!isRegistry(parsed)) throw new VaultError('The workspace list is invalid.');
    return parsed;
  } catch {
    throw new VaultError('The workspace list is invalid.');
  }
}

async function writeRegistry(registry: VaultRegistry): Promise<void> {
  await setItemAsync(REGISTRY_KEY, JSON.stringify(registry), OPTIONS);
}

export async function ensureRegistry(): Promise<VaultRegistry> {
  const existing = await readRegistry();
  if (existing && existing.vaults.length > 0 && pickActive(existing)) return existing;
  const fresh = defaultRegistry();
  await writeRegistry(fresh);
  return fresh;
}

export async function listVaults(): Promise<VaultMeta[]> {
  return (await ensureRegistry()).vaults;
}

export async function activeVault(): Promise<VaultMeta> {
  const active = pickActive(await ensureRegistry());
  if (!active) throw new VaultError('No workspace is available.');
  return active;
}

export async function currentProviderKeyRef(): Promise<string> {
  return providerKeyRef((await activeVault()).id);
}

export async function createVault(name: string, icon: string): Promise<VaultMeta> {
  const registry = await ensureRegistry();
  const id = Array.from(await getRandomBytesAsync(8), (byte) => byte.toString(16).padStart(2, '0')).join('');
  const meta: VaultMeta = {
    id,
    name: name.trim().slice(0, 80) || 'Workspace',
    icon,
    createdAt: Date.now(),
    dbFile: `workspace-${id}.db`,
    keyRef: `knoveliq.workspace.${id}`,
  };
  await writeRegistry(addVault(registry, meta));
  return meta;
}

export async function switchVault(id: string): Promise<void> {
  await writeRegistry(activateVault(await ensureRegistry(), id));
}

export async function renameVault(id: string, name: string, icon: string): Promise<void> {
  await writeRegistry(renameIn(await ensureRegistry(), id, name.trim().slice(0, 80) || 'Workspace', icon));
}

async function deleteVaultFiles(meta: VaultMeta): Promise<string[]> {
  const failures: string[] = [];
  const folder = new Directory(Paths.document, 'SQLite');
  for (const name of [meta.dbFile, `${meta.dbFile}-wal`, `${meta.dbFile}-shm`]) {
    const file = new File(folder, name);
    if (!file.exists) continue;
    try {
      file.delete();
    } catch {
      failures.push(name);
    }
  }
  if (failures.length > 0) return failures;
  const refs = [meta.keyRef, providerKeyRef(meta.id), ...vaultSecretKeys(meta.id)];
  if (meta.id === LEGACY_VAULT_ID) refs.push(LEGACY_PROVIDER_KEY_REF);
  for (const ref of refs) {
    try {
      await deleteItemAsync(ref);
    } catch {
      failures.push(ref);
    }
  }
  return failures;
}

export async function deleteVault(id: string): Promise<void> {
  const registry = await ensureRegistry();
  const meta = registry.vaults.find((vault) => vault.id === id);
  if (meta) {
    const failures = await deleteVaultFiles(meta);
    if (failures.length > 0) throw new VaultError('Some vault files could not be erased. Try again.');
  }
  const next = removeVault(registry, id);
  if (next.vaults.length === 0) {
    await deleteItemAsync(REGISTRY_KEY);
    await ensureRegistry();
    return;
  }
  await writeRegistry(next);
}

export async function clearVaults(): Promise<void> {
  const registry = await readRegistry();
  const failures: string[] = [];
  if (registry) {
    for (const meta of registry.vaults) failures.push(...await deleteVaultFiles(meta));
  }
  if (failures.length > 0) throw new VaultError('Some workspace files could not be erased. Try again.');
  await deleteItemAsync(LEGACY_PROVIDER_KEY_REF);
  await deleteItemAsync(REGISTRY_KEY);
}

export type { VaultMeta };
