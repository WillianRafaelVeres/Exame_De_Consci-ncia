import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import { VaultOperations, type VaultStatus } from '../vault/operations';
import { createExpoAndroidVaultStorage } from '../vault/expoAndroidVault';
import { vaultAvailabilityMessage, type VaultAvailability } from '../vault/availability';

const VaultAuthContext = createContext<{ vault: VaultOperations; status: VaultStatus; generation: number; reason: VaultAvailability; unavailableMessage: string } | null>(null);
const serverStatus = (): VaultStatus => 'suspended';

export function VaultAuthProvider({ children }: { children: ReactNode }) {
  const [{ vault, reason }] = useState(() => {
    const { storage, reason } = createExpoAndroidVaultStorage();
    return { vault: new VaultOperations(storage, { foreground: false }), reason };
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
      // O diálogo nativo tira o foco enquanto ainda não existe acesso a dados.
      // A saída real da Activity continua revogando a sessão no Android e no JS.
      if (vault.getSnapshot() !== 'authenticating') update();
    }) : undefined;
    const checkFocus = vault.subscribe(() => {
      if (!focused && vault.getSnapshot() !== 'authenticating') update();
    });
    const focus = Platform.OS === 'android' ? AppState.addEventListener('focus', () => {
      focused = true;
      update();
    }) : undefined;

    update();
    return () => {
      change?.remove();
      blur?.remove();
      focus?.remove();
      checkFocus();
      vault.setForeground(false);
    };
  }, [vault]);

  return <VaultAuthContext.Provider value={{ vault, status, generation, reason, unavailableMessage: vaultAvailabilityMessage(reason) }}>{children}</VaultAuthContext.Provider>;
}

export function useVault() {
  const value = useContext(VaultAuthContext);
  if (value === null) throw new Error('VaultAuthProvider ausente.');
  return value;
}

export function useVaultStatus(): VaultStatus {
  return useVault().status;
}
