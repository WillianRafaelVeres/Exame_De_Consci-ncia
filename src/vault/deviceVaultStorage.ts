import type {
  VaultCycle, VaultDiscardReceipt, VaultPurpose, VaultStorage, VaultStorageSession,
} from './storageContract';

export type VaultSlot = 'legacy' | 'exam' | 'intentions';

export interface DeviceVaultBridge {
  isAvailable(): boolean;
  prepare(requestId: string, purpose: VaultPurpose): boolean;
  authenticate(requestId: string, purpose: VaultPurpose): Promise<VaultCycle | null>;
  revoke(requestId: string): void;
  read(requestId: string, slot: VaultSlot): Promise<string | null>;
  replace(requestId: string, slot: VaultSlot, expected: string | null, replacement: string): Promise<boolean>;
  seal(requestId: string): Promise<void>;
  discard(requestId: string): Promise<void>;
  verifyDiscard(requestId: string): Promise<VaultDiscardReceipt | null>;
}

export function createDeviceVaultStorage(
  bridge: DeviceVaultBridge,
  requestId: () => string,
): VaultStorage | null {
  if (!bridge.isAvailable()) return null;
  return {
    async authenticate(signal, purpose) {
      if (signal.aborted) return null;
      const id = requestId();
      let closed = false;
      let revoked = false;
      let active = false;
      const close = () => {
        closed = true;
        if (revoked) return;
        try {
          bridge.revoke(id);
        } catch {
          throw new Error('vault-revocation-failed');
        }
        revoked = true;
        signal.removeEventListener('abort', cancel);
      };
      const cancel = () => {
        try { close(); } catch { /* close() retries at the session boundary. */ }
      };
      signal.addEventListener('abort', cancel, { once: true });

      const call = async <T>(operationSignal: AbortSignal, action: () => Promise<T>) => {
        if (signal !== operationSignal || closed || signal.aborted) throw new Error('vault-closed');
        try {
          const result = await action();
          if (closed || signal.aborted) throw new Error('vault-closed');
          return result;
        } catch {
          throw new Error('vault-operation-failed');
        }
      };

      try {
        if (!bridge.prepare(id, purpose) || closed || signal.aborted) return null;
        const cycle = await bridge.authenticate(id, purpose);
        if (closed || signal.aborted || !cycle) return null;

        const session: VaultStorageSession = {
          cycle,
          close,
          readImport: (token) => call(token, () => bridge.read(id, 'legacy')),
          replaceImport: (expected, value, token) => call(token, () => bridge.replace(id, 'legacy', expected, value)),
          readExamJournal: (token) => call(token, () => bridge.read(id, 'exam')),
          replaceExamJournal: (expected, value, token) => call(token, () => bridge.replace(id, 'exam', expected, value)),
          readRosaryIntentions: (token) => call(token, () => bridge.read(id, 'intentions')),
          replaceRosaryIntentions: (expected, value, token) => call(token, () => bridge.replace(id, 'intentions', expected, value)),
          sealCycleForDiscard: (token) => call(token, () => bridge.seal(id)),
          completeCycleDiscard: (token) => call(token, () => bridge.discard(id)),
          verifyCycleDiscard: (token) => call(token, () => bridge.verifyDiscard(id)),
        };
        active = true;
        return session;
      } catch {
        throw new Error('vault-authentication-failed');
      } finally {
        if (!active) close();
      }
    },
  };
}
