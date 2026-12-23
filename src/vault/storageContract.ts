/**
 * Boundary of the device adapter. Data must be encrypted before any durable
 * write. The adapter owns keys and crash recovery.
 *
 * Three compartments:
 * - cycle records: read and written only inside an authenticated session;
 * - deposits: written by anyone holding the app, read only inside a session;
 * - open store: encrypted at rest, no authentication (never put sins here).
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

/** One write-only record waiting to be moved into the cycle. */
export type VaultDeposit = {
  key: string;
  /** Changes on every write to the same key. */
  stamp: string;
  /** Null when this record cannot be decrypted. It must stay in place. */
  payload: string | null;
};

export interface OpenStorage {
  readIntentions(): Promise<string | null>;
  /** Atomic and durable compare-and-replace. */
  replaceIntentions(expected: string | null, replacement: string): Promise<boolean>;
}

export interface VaultStorage {
  /**
   * Atomically and durably replace the deposit of this key, without any
   * authentication. The content can only be decrypted inside a session.
   */
  deposit(key: string, payload: string): Promise<void>;
  /** Whether the locked cycle still holds intentions written by version 2.0.2. */
  hasLegacyIntentions(): boolean;
  /** Hide the current window from screenshots and from the recent apps list. */
  protectScreen?(): void;
  /** Overrides the open store given to VaultOperations. Used by test fixtures. */
  readonly open?: OpenStorage;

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

  /** Every pending deposit, including those that could not be decrypted. */
  readDeposits(signal: AbortSignal): Promise<VaultDeposit[]>;
  /** Remove a deposit only if it was not rewritten since it was read. */
  removeDeposit(key: string, stamp: string, signal: AbortSignal): Promise<boolean>;

  /** Intentions kept in the cycle by version 2.0.2. Only read and cleared, never written again. */
  readRosaryIntentions(signal: AbortSignal): Promise<string | null>;
  clearRosaryIntentions(signal: AbortSignal): Promise<void>;

  /**
   * Accepted by access and discard sessions. Before sealing an open cycle, destroy
   * the deposits still pending: they belong to the period being confessed. Deposits
   * written after the seal belong to the next cycle and must survive a resumed discard.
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
