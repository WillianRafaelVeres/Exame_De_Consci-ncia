import { requireOptionalNativeModule } from 'expo';
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';
import type { VaultAvailability } from './availability';
import { createDeviceOpenStorage, createDeviceVaultStorage, type DeviceVaultBridge } from './deviceVaultStorage';

export function createExpoAndroidVaultStorage() {
  const unavailable = { storage: null, open: null, reason: 'native-unavailable' as const };
  if (Platform.OS !== 'android') return unavailable;

  try {
    const bridge = requireOptionalNativeModule<DeviceVaultBridge & { availabilityReason?: () => VaultAvailability }>('BrisaVault');
    if (!bridge) return unavailable;
    const open = createDeviceOpenStorage(bridge);
    const storage = createDeviceVaultStorage(bridge, randomUUID);
    return storage
      ? { storage, open, reason: 'available' as const }
      : { storage: null, open, reason: bridge.availabilityReason?.() ?? unavailable.reason };
  } catch {
    return unavailable;
  }
}
