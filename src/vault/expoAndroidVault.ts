import { requireOptionalNativeModule } from 'expo';
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';
import type { VaultAvailability } from './availability';
import { createDeviceVaultStorage, type DeviceVaultBridge } from './deviceVaultStorage';

export function createExpoAndroidVaultStorage() {
  const unavailable = { storage: null, reason: 'native-unavailable' as const };
  if (Platform.OS !== 'android') return unavailable;

  try {
    const bridge = requireOptionalNativeModule<DeviceVaultBridge & { availabilityReason?: () => VaultAvailability }>('BrisaVault');
    if (!bridge) return unavailable;
    const storage = createDeviceVaultStorage(bridge, randomUUID);
    return storage
      ? { storage, reason: 'available' as const }
      : { storage: null, reason: bridge.availabilityReason?.() ?? unavailable.reason };
  } catch {
    return unavailable;
  }
}
