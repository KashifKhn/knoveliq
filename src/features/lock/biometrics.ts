import * as LocalAuthentication from 'expo-local-authentication';
import { deleteItemAsync, getItemAsync, setItemAsync, WHEN_UNLOCKED_THIS_DEVICE_ONLY } from 'expo-secure-store';
import { vaultBiometricKey } from '@/database/vault-keys';

const OPTIONS = { keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY };

export type BiometricStatus = { available: boolean; enrolled: boolean; label: string };

export async function biometricStatus(): Promise<BiometricStatus> {
  try {
    const [available, enrolled, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    const label = types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)
      ? 'Fingerprint'
      : types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)
        ? 'Face unlock'
        : 'Biometric unlock';
    return { available, enrolled, label };
  } catch {
    return { available: false, enrolled: false, label: 'Biometric unlock' };
  }
}

export async function isBiometricEnabled(vaultId: string): Promise<boolean> {
  return (await getItemAsync(vaultBiometricKey(vaultId)).catch(() => null)) === 'yes';
}

export async function setBiometricEnabled(vaultId: string, enabled: boolean): Promise<void> {
  if (enabled) await setItemAsync(vaultBiometricKey(vaultId), 'yes', OPTIONS);
  else await deleteItemAsync(vaultBiometricKey(vaultId)).catch(() => undefined);
}

export async function authenticateBiometric(reason: string): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: reason,
      cancelLabel: 'Use PIN',
      disableDeviceFallback: true,
    });
    return result.success;
  } catch {
    return false;
  }
}
