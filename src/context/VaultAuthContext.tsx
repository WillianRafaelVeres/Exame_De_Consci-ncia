import React, { createContext, useContext } from 'react';

interface VaultAuthContextValue {
  vaultUnlocked: boolean;
  lockVault: () => void;
}

const lockedPreview: VaultAuthContextValue = {
  vaultUnlocked: false,
  lockVault: () => {},
};

const VaultAuthContext = createContext<VaultAuthContextValue | null>(null);

export function VaultAuthProvider({ children }: { children: React.ReactNode }) {
  // Unlocking requires a verified private backend with key-bound authentication.
  // The Expo preview exposes only the locked state to all protected routes.
  return (
    <VaultAuthContext.Provider value={lockedPreview}>
      {children}
    </VaultAuthContext.Provider>
  );
}

export function useVaultAuth(): VaultAuthContextValue {
  const ctx = useContext(VaultAuthContext);
  if (!ctx) throw new Error('VaultAuthProvider ausente.');
  return ctx;
}
