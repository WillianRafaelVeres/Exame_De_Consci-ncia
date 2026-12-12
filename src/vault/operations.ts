/**
 * Contract for an authenticated device adapter. The adapter must encrypt before
 * writing to durable storage. This module handles only the migration protocol
 * and has no filesystem, Keystore, backup, or network implementation.
 */
export interface VaultStorage {
  authenticate(signal: AbortSignal): Promise<VaultStorageSession | null>;
}

export interface VaultStorageSession {
  /** A unique authenticated handle. Closing it must revoke access synchronously and must not throw. */
  close(): void;
  readImport(signal: AbortSignal): Promise<string | null>;
  /**
   * An atomic and durable compare-and-replace. Honor revocation before commit.
   * If interrupted after commit, leave the complete replacement readable.
   */
  replaceImport(expected: string | null, replacement: string, signal: AbortSignal): Promise<boolean>;
}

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

type State = {
  controller: AbortController;
  connection?: VaultStorageSession;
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
  readonly #storage: VaultStorage;

  constructor(storage: VaultStorage) {
    this.#storage = storage;
  }

  get unlocked(): boolean {
    return this.#state?.connection !== undefined;
  }

  async unlock(): Promise<boolean> {
    this.lock();
    const state: State = { controller: new AbortController() };
    this.#state = state;
    try {
      const connection = await this.#storage.authenticate(state.controller.signal);
      if (this.#state !== state) {
        connection?.close();
        return false;
      }
      if (!connection) {
        this.lock();
        return false;
      }
      state.connection = connection;
      return true;
    } catch {
      if (this.#state !== state) return false;
      this.lock();
      throw new VaultOperationError('storage-failed');
    }
  }

  lock(): void {
    const state = this.#state;
    this.#state = null;
    state?.controller.abort();
    try {
      state?.connection?.close();
    } catch {
      throw new VaultOperationError('storage-failed');
    }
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

  #access() {
    const state = this.#state;
    const connection = state?.connection;
    if (!state || !connection) throw new VaultOperationError('locked');

    const ensureCurrent = () => {
      if (this.#state !== state || state.controller.signal.aborted) {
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
          throw new VaultOperationError('storage-failed');
        }
      },
    };
  }
}
