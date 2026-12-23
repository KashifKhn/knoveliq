const LEGACY_VAULT_ID = 'default';

export function vaultLockKeys(vaultId: string) {
  if (vaultId === LEGACY_VAULT_ID) {
    return {
      enabled: 'knoveliq.lock.enabled',
      credential: 'knoveliq.lock.credential',
      salt: 'knoveliq.lock.salt',
      hash: 'knoveliq.lock.hash',
    };
  }
  return {
    enabled: `knoveliq.lock.${vaultId}.enabled`,
    credential: `knoveliq.lock.${vaultId}.credential`,
    salt: `knoveliq.lock.${vaultId}.salt`,
    hash: `knoveliq.lock.${vaultId}.hash`,
  };
}

export function vaultBiometricKey(vaultId: string): string {
  return vaultId === LEGACY_VAULT_ID ? 'knoveliq.biometric.enabled' : `knoveliq.biometric.${vaultId}.enabled`;
}

export function vaultThrottleKey(vaultId: string): string {
  return vaultId === LEGACY_VAULT_ID ? 'knoveliq.lock.throttle' : `knoveliq.lock.${vaultId}.throttle`;
}

export function vaultSecretKeys(vaultId: string): string[] {
  const keys = vaultLockKeys(vaultId);
  return [keys.enabled, keys.credential, keys.salt, keys.hash, vaultBiometricKey(vaultId), vaultThrottleKey(vaultId)];
}
