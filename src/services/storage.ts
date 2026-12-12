import AsyncStorage from '@react-native-async-storage/async-storage';
import { isPublicStorageKey, VAULT_UNAVAILABLE_MESSAGE } from '../vault/availability';

// This adapter is exclusively for public app assets and preferences. Private
// collections, including the old keys, belong to a separate storage boundary.
function requirePublicKey(key: string): void {
  if (!isPublicStorageKey(key)) throw new Error(VAULT_UNAVAILABLE_MESSAGE);
}

export async function getJson<T>(key: string): Promise<T | null> {
  const raw = await getString(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function setJson<T>(key: string, value: T): Promise<void> {
  requirePublicKey(key);
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function getString(key: string): Promise<string | null> {
  if (!isPublicStorageKey(key)) return null;
  return AsyncStorage.getItem(key);
}

export async function setString(key: string, value: string): Promise<void> {
  requirePublicKey(key);
  await AsyncStorage.setItem(key, value);
}

export async function removeItem(key: string): Promise<void> {
  requirePublicKey(key);
  await AsyncStorage.removeItem(key);
}

export async function removeItems(keys: string[]): Promise<void> {
  const allowed = [...keys];
  allowed.forEach(requirePublicKey);
  if (allowed.length === 0) return;
  await AsyncStorage.multiRemove(allowed);
}
