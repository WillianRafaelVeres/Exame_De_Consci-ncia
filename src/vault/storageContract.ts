/**
 * Boundary for a future authenticated device adapter. Data must be encrypted
 * before any durable write. The adapter owns keys and crash recovery.
 */
export type VaultPurpose = 'access' | 'discard';
export type VaultCycle = {
  /** Opaque generation identifier. Never embed dates or user data. */
  id: string;
  phase: 'open' | 'discard-pending' | 'discarded';
};

export type VaultDiscardReceipt = {
  cycleId: string;
  keyUnavailable: true;
  artifactsCleared: true;
};

export interface VaultStorage {
  /**
   * Require authentication for the requested purpose and bind the handle to one
   * cycle. An interrupted seal must be recovered or rejected before exposing
   * access. Report pending or unverified closed state without opening a new cycle.
   * A new cycle needs fresh access authentication after durable discard verification.
   */
  authenticate(signal: AbortSignal, purpose: VaultPurpose): Promise<VaultStorageSession | null>;
}

export interface VaultStorageSession {
  readonly cycle: Readonly<VaultCycle>;
  /** A unique authenticated handle. Closing it must revoke access synchronously and must not throw. */
  close(): void;

  readImport(signal: AbortSignal): Promise<string | null>;
  /**
   * An atomic and durable compare-and-replace. Honor revocation before commit.
   * If interrupted after commit, leave the complete replacement readable.
   */
  replaceImport(expected: string | null, replacement: string, signal: AbortSignal): Promise<boolean>;

  /** Authenticated data of the bound cycle only. Never backed by public storage. */
  readExamJournal(signal: AbortSignal): Promise<string | null>;
  /** Same atomicity, encryption and revocation guarantees as replaceImport. */
  replaceExamJournal(expected: string | null, replacement: string, signal: AbortSignal): Promise<boolean>;

  /** Intenções pessoais da sessão e do ciclo ativos. Sem chaves do armazenamento público. */
  readRosaryIntentions(signal: AbortSignal): Promise<string | null>;
  replaceRosaryIntentions(expected: string | null, replacement: string, signal: AbortSignal): Promise<boolean>;

  /**
   * Durably seal the bound cycle before any destructive step and deny reads and
   * writes across all handles. An uncertain commit must never appear open.
   * Repeating the seal on the same pending cycle must be safe.
   */
  sealCycleForDiscard(signal: AbortSignal): Promise<void>;
  /**
   * Resume a sealed cycle only. Permanently revoke its key and clear its data
   * and derived artifacts before recording completion. Repeating each step
   * must be safe after interruption. Never affect another cycle or the legacy source.
   */
  completeCycleDiscard(signal: AbortSignal): Promise<void>;
  /** Read back durable completion and independently verify the key and the cleanup. */
  verifyCycleDiscard(signal: AbortSignal): Promise<VaultDiscardReceipt | null>;
}
