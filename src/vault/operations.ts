import {
  applyExamDeposits, decodeExamDeposit, encodeExamDeposit, examDepositKey, type ExamDeposit, type ExamPurposeReview,
} from './examDeposits';
import { decodeExamJournal, isExamEntry, type ExamEntry, type ExamJournal } from './examJournal';
import {
  emptyRosaryIntentions, isRosaryIntentionChanges, mergeRosaryIntentions, readRosaryIntentions,
  type RosaryIntentions, type RosaryIntentionsStore,
} from './rosaryIntentions';
import type { OpenStorage, VaultCycle, VaultPurpose, VaultStorage, VaultStorageSession } from './storageContract';

export type VaultDiscardConfirmation = {
  /** Valid once and only for the session it was offered in. */
  confirm(): Promise<void>;
  cancel(): void;
  /** True when intentions written in version 2.0.2 could not be rescued and would be erased too. */
  losesIntentions: boolean;
};

const legacyCollections = {
  'custodia:sins': 'array',
  'custodia:exams': 'object',
  'custodia:confessions': 'array',
  'custodia:exam_purposes': 'array',
  'custodia:rosary_intentions:v1': 'object',
} as const;

type LegacyKey = keyof typeof legacyCollections;
export type LegacyVaultSnapshot = Readonly<Record<LegacyKey, string | null>>;

export interface LegacyVaultSource {
  /** A consistent, read-only snapshot, with null for every absent collection. */
  capture(signal: AbortSignal): Promise<LegacyVaultSnapshot>;
}

type FailureCode = 'locked' | 'storage-failed' | 'invalid-snapshot' | 'import-conflict';

export class VaultOperationError extends Error {
  readonly code: FailureCode;

  constructor(code: FailureCode) {
    super(code);
    this.name = 'VaultOperationError';
    this.code = code;
  }
}

export type VaultStatus =
  | 'unavailable' | 'suspended' | 'locked' | 'authenticating' | 'unlocked' | 'error'
  | 'confirming-discard' | 'discarding' | 'discard-pending';

export interface VaultClock {
  now(): number;
  /** Schedule one callback asynchronously and return a non-throwing cancellation function. */
  schedule(callback: () => void, delayMs: number): () => void;
}

/**
 * Reading works from memory after one unlock, so it does not depend on the five
 * minutes of the Keystore key. The vault still locks when the app leaves the screen.
 */
const ACCESS_SESSION_MS = 30 * 60_000;
/** Slightly under the 300 s the native session accepts operations. */
const DISCARD_WINDOW_MS = 290_000;
/** Minimum time left for the person to confirm without authenticating again. */
const DISCARD_MARGIN_MS = 60_000;
const monotonicClock: VaultClock = {
  now: () => performance.now(),
  schedule(callback, delayMs) {
    const timer = setTimeout(callback, delayMs);
    return () => clearTimeout(timer);
  },
};

type GuardedAccess = {
  ensureCurrent(): void;
  call<T>(action: (session: VaultStorageSession, signal: AbortSignal) => Promise<T>): Promise<T>;
};

type State = {
  generation: number;
  purpose: VaultPurpose;
  controller: AbortController;
  cycle?: VaultCycle;
  discardStarted?: boolean;
  connection?: VaultStorageSession;
  attempt?: Promise<boolean>;
  deadline?: number;
  lastTick?: number;
  openedAt?: number;
  /** Decrypted once at unlock. Dropped with the state when the vault locks. */
  journal?: ExamJournal;
  unreadable?: number;
  /** Exams saved while the journal was still being opened. */
  late: ExamDeposit[];
  connectionLost?: boolean;
  cancelTimer?: () => void;
};

const legacyKeys = Object.keys(legacyCollections) as LegacyKey[];

function isDictionary(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validateSnapshot(value: unknown): LegacyVaultSnapshot {
  if (!isDictionary(value) || Object.keys(value).length !== legacyKeys.length) {
    throw new VaultOperationError('invalid-snapshot');
  }
  const snapshot = {} as Record<LegacyKey, string | null>;
  for (const key of legacyKeys) {
    const raw = Object.hasOwn(value, key) ? value[key] : undefined;
    if (raw === null) {
      snapshot[key] = raw;
      continue;
    }
    try {
      if (typeof raw !== 'string') throw new VaultOperationError('invalid-snapshot');
      const parsed: unknown = JSON.parse(raw);
      if (legacyCollections[key] === 'array' ? !Array.isArray(parsed) : !isDictionary(parsed)) {
        throw new VaultOperationError('invalid-snapshot');
      }
      snapshot[key] = raw;
    } catch {
      throw new VaultOperationError('invalid-snapshot');
    }
  }
  return snapshot;
}

function encodeImport(phase: 'staged' | 'verified', snapshot: LegacyVaultSnapshot): string {
  return JSON.stringify({ version: 1, phase, snapshot });
}

export class VaultOperations {
  #state: State | null = null;
  #generation = 0;
  #foreground: boolean;
  #status: VaultStatus;
  #discardTarget: string | null = null;
  #revocationFailed = false;
  #revoking = false;
  readonly #listeners = new Set<() => void>();
  readonly #storage: VaultStorage | null;
  readonly #clock: VaultClock;
  readonly #autoLockMs: number;
  readonly #discardMs: number;
  readonly #open: OpenStorage | null;
  readonly #intentions: RosaryIntentionsStore | null;
  readonly #onOpen?: (journal: ExamJournal) => Promise<void>;
  #legacyIntentions: boolean;
  #writes: Promise<void> = Promise.resolve();

  constructor(storage: VaultStorage | null, options: {
    clock?: VaultClock;
    autoLockMs?: number;
    foreground?: boolean;
    open?: OpenStorage | null;
    /** Runs on every unlock, before the vault is announced as open. Failures are ignored. */
    onOpen?: (journal: ExamJournal) => Promise<void>;
  } = {}) {
    this.#storage = storage;
    this.#clock = options.clock ?? monotonicClock;
    this.#autoLockMs = options.autoLockMs ?? ACCESS_SESSION_MS;
    if (!Number.isFinite(this.#autoLockMs) || this.#autoLockMs <= 0 || this.#autoLockMs > 2_147_483_647) {
      throw new RangeError('invalid-vault-session-duration');
    }
    this.#discardMs = Math.min(this.#autoLockMs, DISCARD_WINDOW_MS);
    this.#open = options.open ?? storage?.open ?? null;
    this.#intentions = this.#open && this.#createIntentionsStore(this.#open);
    this.#onOpen = options.onOpen;
    this.#legacyIntentions = this.#open !== null && (storage?.hasLegacyIntentions() ?? false);
    this.#foreground = options.foreground ?? true;
    this.#status = this.#closedStatus('locked');
  }

  getSnapshot = (): VaultStatus => this.#status;

  getAccessGeneration = (): number => this.#status === 'unlocked' ? this.#state?.generation ?? 0 : 0;

  get available(): boolean {
    return this.#storage !== null;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => { this.#listeners.delete(listener); };
  };

  get unlocked(): boolean {
    const state = this.#state;
    return state?.purpose === 'access' && state.journal !== undefined && this.#remaining(state) !== null;
  }

  setForeground(active: boolean): void {
    if (this.#foreground === active) return;
    this.#foreground = active;
    if (active) this.#publish(this.#closedStatus('locked'));
    else this.#closeSafely('locked');
  }

  unlock(): Promise<boolean> {
    if (!this.#storage || !this.#canAuthenticate() || this.#discardTarget || this.#state?.purpose === 'discard') {
      return Promise.resolve(false);
    }
    if (this.unlocked) return Promise.resolve(true);
    if (this.#revocationFailed) return Promise.resolve(false);
    if (this.#state?.attempt) return this.#state.attempt;
    return this.#startAuthentication('access', this.#storage).attempt;
  }

  async authenticateForDiscard(): Promise<VaultDiscardConfirmation | null> {
    const storage = this.#storage;
    if (!storage || !this.#canAuthenticate() || this.#state?.purpose === 'discard') return null;

    // One authentication is enough: the open session is converted into a permission that
    // still needs the explicit confirmation. Opening first also rescues what is not a sin
    // (intentions and preferences of 2.0.2) before the cycle is destroyed.
    if (this.#discardTarget === null) {
      if (!this.#canOfferDiscard()) {
        this.#close('locked');
        let failed = false;
        const opened = await this.unlock().catch(() => { failed = true; return false; });
        if (!opened && !failed && this.#discardTarget === null) return null;
      }
      const current = this.#state;
      if (current && this.#canOfferDiscard()) return this.#offerDiscard(current);
    }

    // An interrupted discard, or a cycle that cannot be opened, takes its own authentication.
    if (!this.#canAuthenticate()) return null;
    this.#close('locked');
    if (!this.#canAuthenticate() || this.#state) return null;
    const { state, attempt } = this.#startAuthentication('discard', storage);
    if (!await attempt || this.#remaining(state) === null) return null;
    return this.#discardPermit(state);
  }

  #canOfferDiscard(): boolean {
    const state = this.#state;
    return !!state && this.unlocked && !state.connectionLost && state.lastTick !== undefined
      && state.openedAt !== undefined && state.lastTick - state.openedAt <= DISCARD_WINDOW_MS - DISCARD_MARGIN_MS;
  }

  #offerDiscard(state: State): VaultDiscardConfirmation {
    state.cancelTimer?.();
    state.cancelTimer = undefined;
    state.purpose = 'discard';
    state.journal = undefined;
    state.deadline = Math.min(state.deadline!, state.openedAt! + this.#discardMs);
    this.#publish('confirming-discard');
    const remaining = this.#remaining(state);
    if (remaining !== null) this.#schedule(state, remaining);
    return this.#discardPermit(state);
  }

  #discardPermit(state: State): VaultDiscardConfirmation {
    return {
      losesIntentions: this.#legacyIntentions,
      confirm: () => this.#discardCycle(state),
      cancel: () => {
        if (this.#state === state && !state.discardStarted) this.lock();
      },
    };
  }

  #canAuthenticate(): boolean {
    return this.#foreground && !this.#revocationFailed && !this.#revoking;
  }

  #startAuthentication(purpose: VaultPurpose, storage: VaultStorage) {
    const state: State = { purpose, generation: ++this.#generation, controller: new AbortController(), late: [] };
    this.#state = state;
    const attempt = Promise.resolve().then(() => this.#authenticate(state, storage));
    state.attempt = attempt;
    this.#publish('authenticating');
    return { state, attempt };
  }

  async #authenticate(state: State, storage: VaultStorage): Promise<boolean> {
    if (this.#state !== state) return false;
    try {
      const connection = await storage.authenticate(state.controller.signal, state.purpose);
      if (this.#state !== state) {
        try {
          connection?.close();
        } catch {
          this.#revocationFailed = true;
          this.#closeSafely('error');
        }
        return false;
      }
      if (!connection) {
        this.lock();
        return false;
      }

      state.connection = connection;
      const cycle = connection.cycle;
      if (!cycle || typeof cycle.id !== 'string' || !cycle.id.trim() ||
          !['open', 'discard-pending', 'discarded'].includes(cycle.phase) ||
          (this.#discardTarget !== null && cycle.id !== this.#discardTarget)) {
        throw new VaultOperationError('storage-failed');
      }
      state.cycle = { id: cycle.id, phase: cycle.phase };
      // Also covers a discard that finished but was never verified: both must be resumed.
      if (cycle.phase === 'discard-pending' || (state.purpose === 'access' && cycle.phase === 'discarded')) {
        this.#discardTarget = cycle.id;
      }
      if (state.purpose === 'access' && cycle.phase !== 'open') {
        this.lock();
        return false;
      }

      const now = this.#clock.now();
      const duration = state.purpose === 'access' ? this.#autoLockMs : this.#discardMs;
      const deadline = now + duration;
      if (!Number.isFinite(now) || !Number.isFinite(deadline) || deadline <= now) {
        throw new VaultOperationError('storage-failed');
      }
      state.lastTick = now;
      state.openedAt = now;
      state.deadline = deadline;
      this.#schedule(state, duration);
      if (state.purpose === 'access') await this.#openJournal(state, connection);
      if (this.#state !== state || this.#remaining(state) === null) return false;
      this.#publish(state.purpose === 'access' ? 'unlocked' : 'confirming-discard');
      return this.#state === state;
    } catch {
      if (this.#state !== state) return false;
      this.#closeSafely('error');
      throw new VaultOperationError('storage-failed');
    }
  }

  lock(): void {
    this.#close('locked');
  }

  #closedStatus(next: 'locked' | 'error'): VaultStatus {
    if (!this.#foreground) return 'suspended';
    if (!this.#storage) return 'unavailable';
    if (this.#revocationFailed || next === 'error') return 'error';
    return this.#discardTarget === null ? 'locked' : 'discard-pending';
  }

  #publish(status: VaultStatus): void {
    if (this.#status === status) return;
    this.#status = status;
    for (const listener of this.#listeners) listener();
  }

  #close(next: 'locked' | 'error'): void {
    if (this.#revoking) return;
    const state = this.#state;
    this.#state = null;
    this.#revoking = true;

    try {
      try {
        state?.controller.abort();
        state?.cancelTimer?.();
      } finally {
        state?.connection?.close();
      }
    } catch {
      this.#revocationFailed = true;
      throw new VaultOperationError('storage-failed');
    } finally {
      this.#revoking = false;
      this.#publish(this.#closedStatus(next));
    }
  }

  #closeSafely(next: 'locked' | 'error'): void {
    try {
      this.#close(next);
    } catch {
      // A failed revocation is latched by #close. No further authentication is offered.
    }
  }

  #remaining(state: State): number | null {
    if (this.#state !== state || !this.#foreground || state.deadline === undefined || state.lastTick === undefined) {
      return null;
    }
    let now: number;
    try {
      now = this.#clock.now();
    } catch {
      this.#closeSafely('error');
      return null;
    }

    if (!Number.isFinite(now) || now < state.lastTick) {
      this.#closeSafely('error');
      return null;
    }
    const remaining = state.deadline - now;
    if (remaining <= 0) {
      this.#closeSafely('locked');
      return null;
    }
    state.lastTick = now;
    return remaining;
  }

  #schedule(state: State, delay: number): void {
    state.cancelTimer = this.#clock.schedule(() => {
      if (this.#state !== state) return;
      state.cancelTimer = undefined;
      const remaining = this.#remaining(state);
      if (remaining === null) return;
      try {
        this.#schedule(state, remaining);
      } catch {
        this.#closeSafely('error');
      }
    }, Math.ceil(delay));
  }

  async importLegacy(source: LegacyVaultSource): Promise<void> {
    const access = this.#access();
    const snapshot = validateSnapshot(await access.call((_, signal) => source.capture(signal)));
    const staged = encodeImport('staged', snapshot);
    const verified = encodeImport('verified', snapshot);
    const read = () => access.call((connection, signal) => connection.readImport(signal));
    const replace = (expected: string | null, payload: string) =>
      access.call((connection, signal) => connection.replaceImport(expected, payload, signal));

    let stored = await read();
    if (stored === null) {
      await replace(null, staged);
      stored = await read();
    }
    access.ensureCurrent();
    if (stored === verified) return;
    if (stored !== staged) throw new VaultOperationError('import-conflict');

    // A staged copy is never presented as imported. Promote only after readback.
    await replace(staged, verified);
    const confirmed = await read();
    access.ensureCurrent();
    if (confirmed !== verified) throw new VaultOperationError('import-conflict');
  }

  async readImportedLegacy(): Promise<LegacyVaultSnapshot | null> {
    const access = this.#access();
    const payload = await access.call((connection, signal) => connection.readImport(signal));
    access.ensureCurrent();
    if (payload === null) return null;
    try {
      const record: unknown = JSON.parse(payload);
      if (!isDictionary(record) || record.version !== 1) {
        throw new VaultOperationError('invalid-snapshot');
      }
      const snapshot = validateSnapshot(record.snapshot);
      if (record.phase === 'staged') return null;
      if (record.phase !== 'verified') throw new VaultOperationError('invalid-snapshot');
      return snapshot;
    } catch {
      throw new VaultOperationError('invalid-snapshot');
    }
  }

  /** Served from the copy decrypted at unlock, for as long as the vault stays open. */
  async readExamJournal(): Promise<ExamJournal> {
    const journal = this.unlocked ? this.#state?.journal : undefined;
    if (!journal) throw new VaultOperationError('locked');
    return journal;
  }

  /** Notes kept on disk that this unlock could not decrypt. */
  getUnreadableCount = (): number => (this.unlocked ? this.#state?.unreadable ?? 0 : 0);

  /**
   * Never asks for authentication. Saving the same exam again replaces the previous
   * version, so an exam in progress can be saved as often as needed.
   */
  saveExam(entry: ExamEntry, review?: ExamPurposeReview): Promise<void> {
    const storage = this.#storage;
    if (!isExamEntry(entry)) return Promise.reject(new VaultOperationError('invalid-snapshot'));
    if (!storage) return Promise.reject(new VaultOperationError('storage-failed'));
    const deposit: ExamDeposit = { savedAt: Date.now(), entry, review };
    const payload = encodeExamDeposit(deposit);
    const write = this.#writes.then(async () => {
      try {
        await storage.deposit(examDepositKey(entry.id), payload);
      } catch {
        throw new VaultOperationError('storage-failed');
      }
      const state = this.#state;
      if (state?.purpose !== 'access') return;
      if (state.journal) state.journal = applyExamDeposits(state.journal, [deposit]);
      else state.late.push(deposit);
    });
    this.#writes = write.catch(() => undefined);
    return write;
  }

  protectScreen(): void {
    this.#storage?.protectScreen?.();
  }

  /** Move the deposits into the journal: apply, commit, and only then remove them. */
  async #openJournal(state: State, connection: VaultStorageSession): Promise<void> {
    const signal = state.controller.signal;
    let journal: ExamJournal | undefined;
    let failure: unknown;
    try {
      const previous = await connection.readExamJournal(signal);
      const stored = decodeExamJournal(previous);
      const deposits = (await connection.readDeposits(signal))
        .map(({ key, stamp, payload }) => ({ key, stamp, deposit: decodeExamDeposit(payload) }));
      const readable = deposits.flatMap(({ deposit }) => deposit ?? []);
      journal = applyExamDeposits(stored, readable);
      if (journal !== stored && !await connection.replaceExamJournal(previous, JSON.stringify(journal), signal)) {
        throw new VaultOperationError('storage-failed');
      }
      state.unreadable = deposits.length - readable.length;
      try {
        for (const { key, stamp, deposit } of deposits) {
          if (deposit) await connection.removeDeposit(key, stamp, signal);
        }
      } catch {
        // The journal is committed. Leftovers are applied again, harmlessly, on the next unlock.
        state.connectionLost = true;
      }
    } catch (error) {
      failure = error;
    }

    try {
      await this.#rescueIntentions(connection, signal);
    } catch {
      // The native session is gone after a failure, but what was already read stays valid.
      state.connectionLost = true;
    }
    if (failure || !journal) throw failure;
    if (this.#state !== state) return;
    try { await this.#onOpen?.(journal); } catch { /* Retried on the next unlock. */ }
    state.journal = applyExamDeposits(journal, state.late);
    state.late = [];
  }

  /** The store is always the same object and never depends on the vault being open. */
  openRosaryIntentions(): RosaryIntentionsStore | null {
    return this.#intentions;
  }

  /** True while intentions typed in version 2.0.2 are still inside the locked cycle. */
  hasLegacyIntentions = (): boolean => this.#legacyIntentions;

  async #rescueIntentions(connection: VaultStorageSession, signal: AbortSignal): Promise<void> {
    if (!this.#legacyIntentions || !this.#open) return;
    const old = readRosaryIntentions(await connection.readRosaryIntentions(signal));
    if (old) await this.#updateIntentions(this.#open, (current) => mergeRosaryIntentions(current, old));
    await connection.clearRosaryIntentions(signal);
    this.#legacyIntentions = false;
  }

  async #updateIntentions(open: OpenStorage, change: (current: RosaryIntentions) => RosaryIntentions): Promise<void> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const raw = await open.readIntentions();
      const payload = JSON.stringify(change(readRosaryIntentions(raw) ?? emptyRosaryIntentions()));
      if (raw === payload || await open.replaceIntentions(raw, payload)) return;
    }
    throw new VaultOperationError('storage-failed');
  }

  #createIntentionsStore(open: OpenStorage): RosaryIntentionsStore {
    return {
      async load() {
        try {
          return readRosaryIntentions(await open.readIntentions());
        } catch {
          throw new VaultOperationError('storage-failed');
        }
      },
      save: async (changes) => {
        if (!isRosaryIntentionChanges(changes)) throw new VaultOperationError('invalid-snapshot');
        if (!Object.keys(changes).length) return;
        const entered = Object.fromEntries(Object.entries(changes).map(([group, values]) => [group, [...values]]));
        try {
          await this.#updateIntentions(open, (current) => ({ ...current, ...entered }));
        } catch {
          throw new VaultOperationError('storage-failed');
        }
      },
    };
  }

  async #discardCycle(state: State): Promise<void> {
    const cycle = state.cycle;
    const connection = state.connection;
    if (!connection || !cycle || state.purpose !== 'discard' || state.discardStarted || this.#remaining(state) === null) {
      throw new VaultOperationError('locked');
    }

    state.discardStarted = true;
    this.#discardTarget = cycle.id;
    this.#publish('discarding');
    const access = this.#guarded(state, connection);
    if (cycle.phase !== 'discarded') {
      await access.call((session, signal) => session.sealCycleForDiscard(signal));
      await access.call((session, signal) => session.completeCycleDiscard(signal));
    }
    await access.call(async (session, signal) => {
      const receipt = await session.verifyCycleDiscard(signal);
      if (receipt?.cycleId !== cycle.id || receipt.keyUnavailable !== true || receipt.artifactsCleared !== true) {
        throw new VaultOperationError('storage-failed');
      }
    });
    access.ensureCurrent();
    this.#discardTarget = null;
    this.#legacyIntentions = false;
    this.lock();
  }

  #access() {
    const state = this.#state;
    const connection = state?.connection;
    if (!state || !connection || !this.unlocked) throw new VaultOperationError('locked');
    return this.#guarded(state, connection);
  }

  #guarded(state: State, connection: VaultStorageSession): GuardedAccess {
    const ensureCurrent = () => {
      if (state.controller.signal.aborted || this.#remaining(state) === null) {
        throw new VaultOperationError('locked');
      }
    };

    return {
      ensureCurrent,
      call: async <T>(
        action: (session: VaultStorageSession, signal: AbortSignal) => Promise<T>,
      ): Promise<T> => {
        ensureCurrent();
        try {
          const result = await action(connection, state.controller.signal);
          ensureCurrent();
          return result;
        } catch {
          ensureCurrent();
          this.#closeSafely('error');
          throw new VaultOperationError('storage-failed');
        }
      },
    };
  }
}
