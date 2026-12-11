export type VaultMeta = {
  id: string;
  name: string;
  icon: string;
  createdAt: number;
  dbFile: string;
  keyRef: string;
};

export type VaultRegistry = {
  version: 1;
  activeId: string;
  vaults: VaultMeta[];
};

export const LEGACY_VAULT_ID = 'default';
export const LEGACY_DB_FILE = 'workspace.db';
export const LEGACY_KEY_REF = 'knoveliq.workspace.v1';
export const LEGACY_PROVIDER_KEY_REF = 'knoveliq.provider.key.active';

export function providerKeyRef(vaultId: string): string {
  return `knoveliq.provider.key.${vaultId}`;
}

export function defaultVault(now = Date.now()): VaultMeta {
  return { id: LEGACY_VAULT_ID, name: 'Personal Study', icon: 'book', createdAt: now, dbFile: LEGACY_DB_FILE, keyRef: LEGACY_KEY_REF };
}

export function defaultRegistry(now = Date.now()): VaultRegistry {
  return { version: 1, activeId: LEGACY_VAULT_ID, vaults: [defaultVault(now)] };
}

function isVault(value: unknown): value is VaultMeta {
  if (typeof value !== 'object' || value === null) return false;
  const vault = value as Record<string, unknown>;
  return typeof vault.id === 'string'
    && typeof vault.name === 'string'
    && typeof vault.icon === 'string'
    && typeof vault.createdAt === 'number'
    && typeof vault.dbFile === 'string'
    && typeof vault.keyRef === 'string';
}

export function isRegistry(value: unknown): value is VaultRegistry {
  if (typeof value !== 'object' || value === null) return false;
  const registry = value as Record<string, unknown>;
  return registry.version === 1
    && typeof registry.activeId === 'string'
    && Array.isArray(registry.vaults)
    && registry.vaults.every(isVault);
}

export function activeVault(registry: VaultRegistry): VaultMeta | undefined {
  return registry.vaults.find((vault) => vault.id === registry.activeId) ?? registry.vaults[0];
}

export function addVault(registry: VaultRegistry, meta: VaultMeta): VaultRegistry {
  return { ...registry, vaults: [...registry.vaults, meta] };
}

export function activateVault(registry: VaultRegistry, id: string): VaultRegistry {
  if (!registry.vaults.some((vault) => vault.id === id)) return registry;
  return { ...registry, activeId: id };
}

export function renameVault(registry: VaultRegistry, id: string, name: string, icon: string): VaultRegistry {
  return {
    ...registry,
    vaults: registry.vaults.map((vault) => (vault.id === id ? { ...vault, name, icon } : vault)),
  };
}

export function removeVault(registry: VaultRegistry, id: string): VaultRegistry {
  const vaults = registry.vaults.filter((vault) => vault.id !== id);
  if (vaults.some((vault) => vault.id === registry.activeId)) return { ...registry, vaults };
  return { ...registry, vaults, activeId: vaults[0]?.id ?? '' };
}
