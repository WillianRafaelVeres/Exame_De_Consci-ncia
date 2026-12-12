import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { VaultOperations, type VaultStatus } from '../vault/operations';
import { createExpoAndroidVaultStorage } from '../vault/expoAndroidVault';

const VaultAuthContext = createContext<{ vault: VaultOperations; status: VaultStatus; generation: number } | null>(null);
const serverStatus = (): VaultStatus => 'suspended';

export function VaultAuthProvider({ children }: { children: ReactNode }) {
  const [vault] = useState(() => {
    const adapter = createExpoAndroidVaultStorage();
    return new VaultOperations(adapter, { foreground: false });
  });
  const status = useSyncExternalStore(vault.subscribe, vault.getSnapshot, serverStatus);
  const generation = useSyncExternalStore(vault.subscribe, vault.getAccessGeneration, () => 0);

  useEffect(() => {
    let state: AppStateStatus | null = AppState.currentState;
    let focused = true;
    const update = () => vault.setForeground(state === 'active' && focused);
    const change = AppState.addEventListener('change', (next) => {
      state = next;
      update();
    });
    const blur = Platform.OS === 'android' ? AppState.addEventListener('blur', () => {
      focused = false;
      update();
    }) : undefined;
    const focus = Platform.OS === 'android' ? AppState.addEventListener('focus', () => {
      focused = true;
      update();
    }) : undefined;

    update();
    return () => {
      change?.remove();
      blur?.remove();
      focus?.remove();
      vault.setForeground(false);
    };
  }, [vault]);

  return <VaultAuthContext.Provider value={{ vault, status, generation }}>{children}</VaultAuthContext.Provider>;
}

export function useVault() {
  const value = useContext(VaultAuthContext);
  if (value === null) throw new Error('VaultAuthProvider ausente.');
  return value;
}

export function useVaultStatus(): VaultStatus {
  return useVault().status;
}
