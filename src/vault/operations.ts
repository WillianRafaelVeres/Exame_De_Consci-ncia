import { decodeExamJournal, isExamEntry, isExamProfile, type ExamEntry, type ExamJournal, type PurposeReview } from './examJournal';
import type { ExamProfile } from '../types';
import {
  emptyRosaryIntentions, isRosaryIntentionChanges, readRosaryIntentions, type RosaryIntentionsStore,
} from './rosaryIntentions';
import type { VaultCycle, VaultPurpose, VaultStorage, VaultStorageSession } from './storageContract';

export type VaultDiscardConfirmation = {
  /** Valid once and only for the freshly authenticated session. */
  confirm(): Promise<void>;
  cancel(): void;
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

const DEFAULT_SESSION_MS = 5 * 60_000;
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

  constructor(storage: VaultStorage | null, options: {
    clock?: VaultClock;
    autoLockMs?: number;
    foreground?: boolean;
  } = {}) {
    this.#storage = storage;
    this.#clock = options.clock ?? monotonicClock;
    this.#autoLockMs = options.autoLockMs ?? DEFAULT_SESSION_MS;
    if (!Number.isFinite(this.#autoLockMs) || this.#autoLockMs <= 0 || this.#autoLockMs > 2_147_483_647) {
      throw new RangeError('invalid-vault-session-duration');
    }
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
    return state?.purpose === 'access' && state.cycle?.phase === 'open' && this.#remaining(state) !== null;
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

    // Never reuse an access session as permission for a destructive operation.
    this.#close('locked');
    if (!this.#canAuthenticate() || this.#state) return null;
    const { state, attempt } = this.#startAuthentication('discard', storage);
    if (!await attempt || this.#remaining(state) === null) return null;
    return {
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
    const state: State = { purpose, generation: ++this.#generation, controller: new AbortController() };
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
      if (cycle.phase === 'discard-pending') this.#discardTarget = cycle.id;
      if (state.purpose === 'access' && cycle.phase !== 'open') {
        this.lock();
        return false;
      }

      const now = this.#clock.now();
      const deadline = now + this.#autoLockMs;
      if (!Number.isFinite(now) || !Number.isFinite(deadline) || deadline <= now) {
        throw new VaultOperationError('storage-failed');
      }
      state.lastTick = now;
      state.deadline = deadline;
      this.#schedule(state, this.#autoLockMs);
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

  async readExamJournal(): Promise<ExamJournal> {
    const access = this.#access();
    const { journal } = await this.#readJournal(access);
    access.ensureCurrent();
    return journal;
  }

  async isDailyExamComplete(date: string): Promise<boolean> {
    const access = this.#access();
    const { journal } = await this.#readJournal(access);
    access.ensureCurrent();
    return journal.entries.some((entry) => entry.mode === 'daily' && entry.date === date);
  }

  saveExam(entry: ExamEntry, review?: { purposeId: string; value: PurposeReview }): Promise<void> {
    if (!isExamEntry(entry)) return Promise.reject(new VaultOperationError('invalid-snapshot'));
    return this.#changeJournal((journal) => {
      if (journal.entries.some(({ id }) => id === entry.id)) return journal;
      const entries = review ? journal.entries.map((previous) => previous.id === review.purposeId && previous.purpose && !previous.review
        ? { ...previous, review: review.value } : previous) : journal.entries;
      return { ...journal, entries: [...entries, entry] };
    });
  }

  saveExamProfile(profile: ExamProfile): Promise<void> {
    if (!isExamProfile(profile)) return Promise.reject(new VaultOperationError('invalid-snapshot'));
    return this.#changeJournal((journal) => ({ ...journal, profile }));
  }

  async #readJournal(access: GuardedAccess) {
    return access.call(async (connection, signal) => {
      const previous = await connection.readExamJournal(signal);
      return { previous, journal: decodeExamJournal(previous) };
    });
  }

  async #changeJournal(change: (journal: ExamJournal) => ExamJournal): Promise<void> {
    const access = this.#access();
    for (let attempt = 0; attempt < 4; attempt++) {
      const { previous, journal } = await this.#readJournal(access);
      access.ensureCurrent();
      const next = change(journal);
      if (next === journal) return;
      const payload = JSON.stringify(next);
      const committed = await access.call((connection, signal) => connection.replaceExamJournal(previous, payload, signal));
      if (committed) {
        access.ensureCurrent();
        return;
      }
    }
    throw new VaultOperationError('storage-failed');
  }

  openRosaryIntentions(generation: number): RosaryIntentionsStore | null {
    const state = this.#state;
    if (!state?.connection || !generation || this.getAccessGeneration() !== generation) return null;
    const access = this.#guarded(state, state.connection);
    const read = () => access.call(async (connection, signal) => {
      const raw = await connection.readRosaryIntentions(signal);
      return { raw, intentions: readRosaryIntentions(raw) };
    });

    return {
      async load() {
        const { intentions } = await read();
        access.ensureCurrent();
        return intentions;
      },
      async save(changes) {
        access.ensureCurrent();
        if (!isRosaryIntentionChanges(changes)) throw new VaultOperationError('invalid-snapshot');
        if (!Object.keys(changes).length) return;
        const entered = Object.fromEntries(Object.entries(changes).map(([group, values]) => [group, [...values]]));
        for (let attempt = 0; attempt < 4; attempt++) {
          const { raw, intentions } = await read();
          const next = { ...(intentions ?? emptyRosaryIntentions()), ...entered };
          const payload = JSON.stringify(next);
          if (raw === payload) return;
          const saved = await access.call((connection, signal) => connection.replaceRosaryIntentions(raw, payload, signal));
          if (saved) return;
        }
        throw new VaultOperationError('storage-failed');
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
