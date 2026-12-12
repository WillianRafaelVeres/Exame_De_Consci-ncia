import { requireOptionalNativeModule } from 'expo';
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';
import { createDeviceVaultStorage, type DeviceVaultBridge } from './deviceVaultStorage';

export function createExpoAndroidVaultStorage() {
  if (Platform.OS !== 'android') return null;

  try {
    const bridge = requireOptionalNativeModule<DeviceVaultBridge>('BrisaVault');
    return bridge ? createDeviceVaultStorage(bridge, randomUUID) : null;
  } catch {
    return null;
  }
}
