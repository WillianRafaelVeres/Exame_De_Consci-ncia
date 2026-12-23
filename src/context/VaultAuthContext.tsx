import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { VaultOperations, type VaultStatus } from '../vault/operations';
import { createExpoAndroidVaultStorage } from '../vault/expoAndroidVault';
import { syncFromJournal } from '../services/examStatus';
import { vaultAvailabilityMessage, type VaultAvailability } from '../vault/availability';

const VaultAuthContext = createContext<{ vault: VaultOperations; status: VaultStatus; generation: number; reason: VaultAvailability; unavailableMessage: string } | null>(null);
const serverStatus = (): VaultStatus => 'suspended';

export function VaultAuthProvider({ children }: { children: ReactNode }) {
  const [{ vault, reason }] = useState(() => {
    const { storage, open, reason } = createExpoAndroidVaultStorage();
    return { vault: new VaultOperations(storage, { foreground: false, open, onOpen: syncFromJournal }), reason };
  });
  const status = useSyncExternalStore(vault.subscribe, vault.getSnapshot, serverStatus);
  const generation = useSyncExternalStore(vault.subscribe, vault.getAccessGeneration, () => 0);

  useEffect(() => {
    // O bloqueio acompanha a saída real do app (Activity pausada), como no lado nativo. A simples perda
    // de foco não conta: qualquer janela do próprio Brisa ou a barra de notificações tira o foco.
    const update = (state: AppStateStatus | null) => vault.setForeground(state === 'active');
    const change = AppState.addEventListener('change', update);
    update(AppState.currentState);
    return () => {
      change?.remove();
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
