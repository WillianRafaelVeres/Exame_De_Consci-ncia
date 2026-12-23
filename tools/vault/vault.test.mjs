import assert from 'node:assert/strict';
import { test } from 'node:test';
import { vaultAvailabilityMessage, isPublicStorageKey } from '../../src/vault/availability.ts';
import '../prayers/load-ts.mjs';

const { VaultOperationError, VaultOperations } = await import('../../src/vault/operations.ts');

const fixture = Object.freeze({
  'custodia:sins': '[{"id":21,"title":"Anotação fictícia","nearOccasion":"Campo legado fictício"}]',
  'custodia:exams': '{"2026-01-01":{"notes":"Texto fictício","completed":true}}',
  'custodia:confessions': '[{"date":"2026-01-01","sinCount":0}]',
  'custodia:exam_purposes': '[{"text":"Propósito fictício","review":"partly"}]',
  'custodia:rosary_intentions:v1': '{"monday":["Intenção fictícia","","","",""]}',
});

const source = { capture: async () => ({ ...fixture }) };
const hasCode = (code) => (error) => (
  error instanceof VaultOperationError && error.code === code && error.message === code
);

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function fakeClock() {
  let time = 0;
  const tasks = new Set();
  return {
    now: () => time,
    schedule(callback, delay) {
      const task = { callback, at: time + delay };
      tasks.add(task);
      return () => tasks.delete(task);
    },
    advance(ms, run = true) {
      time += ms;
      if (!run) return;
      for (const task of [...tasks]) {
        if (task.at <= time) {
          tasks.delete(task);
          task.callback();
        }
      }
    },
    fireEarly() {
      const [task] = tasks;
      tasks.delete(task);
      task.callback();
    },
    pending: () => tasks.size,
  };
}

// Fills in the parts a given adapter does not model: no deposits, no journal and no old intentions.
function createVault(adapter, options = {}) {
  const storage = adapter && {
    deposit: async () => assert.fail('depósito inesperado'),
    hasLegacyIntentions: () => false,
    async authenticate(...args) {
      const session = await adapter.authenticate(...args);
      return session && {
        readExamJournal: async () => null,
        readDeposits: async () => [],
        ...session,
      };
    },
  };
  return new VaultOperations(storage, { clock: fakeClock(), ...options });
}

const openCycle = Object.freeze({ id: 'fixture-cycle-1', phase: 'open' });

// This double models durable transitions in memory. It contains no cryptography.
function mockAdapter({
  beforeAuthentication, beforeRead, beforeReplace, afterCommit, deny = false,
  beforeSeal, afterSeal, afterKeyRemoval, afterDiscard, beforeVerification, mapReceipt,
} = {}) {
  let value = null;
  let writes = 0;
  let closes = 0;
  let phase = 'open';
  let keyAvailable = true;
  let derived = 'Derivação fictícia';
  let keyRemovals = 0;
  let cycleId = openCycle.id;
  const purposes = [];
  const adapter = {
    async authenticate(signal, purpose) {
      purposes.push(purpose);
      await beforeAuthentication?.(purpose);
      if (deny) return null;
      let closed = false;
      const active = (operationSignal) => {
        assert.equal(operationSignal, signal);
        if (closed || signal.aborted) throw new Error('revoked');
      };

      const boundId = cycleId;
      const data = (operationSignal) => {
        active(operationSignal);
        if (phase !== 'open' || cycleId !== boundId || purpose !== 'access') throw new Error('sealed');
      };
      // Like the native module: an access session may also discard after the confirmation.
      const disposal = (operationSignal) => {
        active(operationSignal);
        if (cycleId !== boundId) throw new Error('wrong target');
      };

      return {
        cycle: { id: boundId, phase },
        close() {
          if (closed) return;
          closed = true;
          closes++;
        },
        async readImport(operationSignal) {
          data(operationSignal);
          await beforeRead?.(value);
          data(operationSignal);
          return value;
        },
        async replaceImport(expected, replacement, operationSignal) {
          data(operationSignal);
          await beforeReplace?.();
          data(operationSignal);
          if (value !== expected) return false;
          value = replacement;
          writes++;
          await afterCommit?.(writes);
          return true;
        },
        async sealCycleForDiscard(operationSignal) {
          disposal(operationSignal);
          await beforeSeal?.();
          disposal(operationSignal);
          if (phase === 'open') phase = 'discard-pending';
          await afterSeal?.();
        },
        async completeCycleDiscard(operationSignal) {
          disposal(operationSignal);
          if (phase !== 'discard-pending') throw new Error('not sealed');
          if (keyAvailable) {
            keyAvailable = false;
            keyRemovals++;
          }
          await afterKeyRemoval?.();
          disposal(operationSignal);
          value = null;
          derived = null;
          phase = 'discarded';
          await afterDiscard?.();
        },
        async verifyCycleDiscard(operationSignal) {
          disposal(operationSignal);
          await beforeVerification?.();
          disposal(operationSignal);
          const receipt = phase === 'discarded' && !keyAvailable && value === null && derived === null
            ? { cycleId: boundId, keyUnavailable: true, artifactsCleared: true }
            : null;
          return mapReceipt ? mapReceipt(receipt) : receipt;
        },
      };
    },
  };

  return {
    adapter, value: () => value, writes: () => writes, closes: () => closes, purposes,
    inspect: () => ({ phase, keyAvailable, derived, keyRemovals }),
    startNextCycle() {
      assert.equal(phase, 'discarded');
      cycleId = 'fixture-cycle-2';
      phase = 'open';
      keyAvailable = true;
      derived = 'Segunda derivação fictícia';
    },
  };
}

test('Expo preview denies private and unknown keys at the storage boundary', () => {
  assert.match(vaultAvailabilityMessage('screen-lock'), /PIN/);
  assert.match(vaultAvailabilityMessage('android-version'), /Android 11/);
  for (const key of [
    ...Object.keys(fixture),
    'custodia:vaultPinHash',
    'custodia:setting:vault_biometric_enabled',
    'custodia:setting:vault_auto_lock_minutes',
    'custodia:setting:exam_profile',
    'custodia:breviario:rezadas',
    'future:unclassified',
  ]) assert.equal(isPublicStorageKey(key), false, key);
  for (const key of ['brisa:exam', 'brisa:preferences', 'custodia:breviario:db', 'custodia:breviario:prefs', 'custodia:prayers']) {
    assert.equal(isPublicStorageKey(key), true, key);
  }
});

test('locked or denied sessions never capture the legacy source', async () => {
  const fake = mockAdapter({ deny: true });
  const vault = createVault(fake.adapter);
  let reads = 0;
  const tracedSource = { capture: async () => { reads++; return fixture; } };
  assert.equal(vault.unlocked, false);
  await assert.rejects(vault.importLegacy(tracedSource), hasCode('locked'));
  assert.equal(await vault.unlock(), false);
  await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  assert.equal(reads, 0);
  assert.equal(fake.writes(), 0);
});

test('migration verifies exact bytes and repeating it preserves the source and destination', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  assert.equal(await vault.unlock(), true);
  await vault.importLegacy(source);
  assert.deepEqual(await vault.readImportedLegacy(), fixture);
  await vault.importLegacy(source);
  assert.equal(fake.writes(), 2);
  assert.deepEqual(await source.capture(), fixture);
  vault.lock();
  assert.equal(vault.unlocked, false);
  assert.equal(fake.closes(), 1);
  await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
});

test('partial, malformed or unexpected source data cannot become a verified import', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  await vault.unlock();
  const { 'custodia:exams': _omitted, ...partial } = fixture;
  for (const invalid of [
    partial,
    { ...fixture, 'custodia:sins': '{"wrong":"shape"}' },
    { ...fixture, 'custodia:exams': 'INVALID-FIXTURE-JSON' },
    { ...fixture, 'custodia:vaultPinHash': 'FAKE-PIN-VERIFIER' },
  ]) {
    await assert.rejects(vault.importLegacy({ capture: async () => invalid }), hasCode('invalid-snapshot'));
  }
  assert.equal(fake.writes(), 0);
});

test('explicit absence of a legacy collection is preserved', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  const partialHistory = { ...fixture, 'custodia:confessions': null };
  await vault.unlock();
  await vault.importLegacy({ capture: async () => partialHistory });
  assert.deepEqual(await vault.readImportedLegacy(), partialHistory);
});

test('interruption after staging keeps the copy invisible and allows resumption', async () => {
  const fake = mockAdapter({
    afterCommit(writes) { if (writes === 1) throw new Error('interrupt after durable stage'); },
  });
  const before = createVault(fake.adapter);
  await before.unlock();
  await assert.rejects(before.importLegacy(source), hasCode('storage-failed'));
  assert.equal(before.getSnapshot(), 'error');
  await assert.rejects(before.readImportedLegacy(), hasCode('locked'));

  const after = createVault(fake.adapter);
  await after.unlock();
  await after.importLegacy(source);
  assert.deepEqual(await after.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('interruption after promotion is recovered without duplicating writes', async () => {
  const fake = mockAdapter({
    afterCommit(writes) { if (writes === 2) throw new Error('interrupt after durable promotion'); },
  });
  const before = createVault(fake.adapter);
  await before.unlock();
  await assert.rejects(before.importLegacy(source), hasCode('storage-failed'));
  before.lock();

  const after = createVault(fake.adapter);
  await after.unlock();
  await after.importLegacy(source);
  assert.deepEqual(await after.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('simultaneous imports of the same snapshot are idempotent', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  await vault.unlock();
  await Promise.all([vault.importLegacy(source), vault.importLegacy(source)]);
  assert.deepEqual(await vault.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('a changed source never replaces an existing import', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  await vault.unlock();
  await vault.importLegacy(source);
  const different = { capture: async () => ({ ...fixture, 'custodia:sins': '[]' }) };
  await assert.rejects(vault.importLegacy(different), hasCode('import-conflict'));
  assert.deepEqual(await vault.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('locking while authentication is pending discards and closes a late handle', async () => {
  const gate = deferred();
  const started = deferred();
  const fake = mockAdapter({ beforeAuthentication() { started.resolve(); return gate.promise; } });
  const vault = createVault(fake.adapter);
  const result = vault.unlock();
  await started.promise;
  vault.lock();
  gate.resolve();
  assert.equal(await result, false);
  assert.equal(vault.unlocked, false);
  assert.equal(fake.closes(), 1);
});

test('locking during a read invalidates its result, even after unlocking again', async () => {
  const gate = deferred();
  const started = deferred();
  let blocked = false;
  const fake = mockAdapter({
    async beforeRead() { if (blocked) { started.resolve(); await gate.promise; } },
  });
  const vault = createVault(fake.adapter);
  await vault.unlock();
  await vault.importLegacy(source);
  blocked = true;
  const result = assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  await started.promise;
  vault.lock();
  await vault.unlock();
  blocked = false;
  gate.resolve();
  await result;
  assert.deepEqual(await vault.readImportedLegacy(), fixture);
});

test('locking before an atomic write leaves no partial data', async () => {
  const gate = deferred();
  const started = deferred();
  const fake = mockAdapter({
    async beforeReplace() { started.resolve(); await gate.promise; },
  });
  const vault = createVault(fake.adapter);
  await vault.unlock();
  const run = assert.rejects(vault.importLegacy(source), hasCode('locked'));
  await started.promise;
  vault.lock();
  gate.resolve();
  await run;
  assert.equal(fake.value(), null);
  assert.equal(fake.writes(), 0);
});

test('errors from the source do not expose private strings or causes', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  await vault.unlock();
  await assert.rejects(
    vault.importLegacy({ capture: async () => { throw new Error('TEXTO FICTÍCIO QUE NÃO SAI DO ADAPTADOR'); } }),
    (error) => hasCode('storage-failed')(error) && error.cause === undefined && !String(error.stack).includes('TEXTO FICTÍCIO'),
  );
  assert.equal(fake.writes(), 0);
});

test('lock scheduled immediately after a read resolves prevents publication', async () => {
  const gate = deferred();
  const verified = JSON.stringify({ version: 1, phase: 'verified', snapshot: fixture });
  const vault = createVault({
    async authenticate() {
      return { cycle: openCycle, close() {}, readImport: () => gate.promise };
    },
  });
  await vault.unlock();
  const result = assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  gate.resolve(verified);
  queueMicrotask(() => vault.lock());
  await result;
});

test('an adapter close failure leaves the session locked and sanitizes the error', async () => {
  const vault = createVault({
    async authenticate() {
      return { cycle: openCycle, close() { throw new Error('DETALHE FICTÍCIO DO ADAPTADOR'); } };
    },
  });
  await vault.unlock();
  assert.throws(() => vault.lock(), hasCode('storage-failed'));
  assert.equal(vault.unlocked, false);
  await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
});

test('an unavailable preview suspends and returns to unavailable without an authenticated route', async () => {
  const clock = fakeClock();
  const states = [];
  const vault = createVault(null, { clock, foreground: false });
  assert.equal(vault.getSnapshot(), 'suspended');
  const unsubscribe = vault.subscribe(() => states.push(vault.getSnapshot()));
  vault.setForeground(true);
  assert.equal(await vault.unlock(), false);
  vault.setForeground(false);
  await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  vault.setForeground(true);
  unsubscribe();
  assert.deepEqual(states, ['unavailable', 'suspended', 'unavailable']);
  assert.equal(clock.pending(), 0);
});

test('simultaneous unlock requests share one prompt and manual lock requires fresh authentication', async () => {
  const gate = deferred();
  let calls = 0;
  const fake = mockAdapter({ async beforeAuthentication() { calls++; await gate.promise; } });
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock });
  const first = vault.unlock();
  const second = vault.unlock();
  assert.equal(first, second);
  assert.equal(vault.getSnapshot(), 'authenticating');
  gate.resolve();
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  assert.equal(calls, 1);
  assert.equal(vault.getSnapshot(), 'unlocked');
  vault.lock();
  assert.equal(vault.getSnapshot(), 'locked');
  assert.equal(clock.pending(), 0);
  assert.equal(await vault.unlock(), true);
  assert.equal(calls, 2);
});

test('leaving the foreground aborts a prompt and a late handle cannot replace fresh authentication', async () => {
  const started = deferred();
  const gate = deferred();
  const states = [];
  let calls = 0;
  const fake = mockAdapter({
    async beforeAuthentication() {
      if (++calls > 1) return;
      started.resolve();
      await gate.promise;
    },
  });
  const vault = createVault(fake.adapter);
  vault.subscribe(() => states.push(vault.getSnapshot()));
  const late = vault.unlock();
  await started.promise;
  vault.setForeground(false);
  assert.equal(vault.getSnapshot(), 'suspended');
  assert.equal(await vault.unlock(), false);
  vault.setForeground(true);
  assert.equal(vault.getSnapshot(), 'locked');
  assert.equal(calls, 1);
  assert.equal(await vault.unlock(), true);
  gate.resolve();
  assert.equal(await late, false);
  assert.equal(vault.getSnapshot(), 'unlocked');
  assert.equal(fake.closes(), 1);
  assert.deepEqual(states, ['authenticating', 'suspended', 'locked', 'authenticating', 'unlocked']);
});

test('foreground return never reopens a suspended session', async () => {
  const fake = mockAdapter();
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock });
  await vault.unlock();
  vault.setForeground(false);
  assert.equal(vault.unlocked, false);
  assert.equal(fake.closes(), 1);
  assert.equal(clock.pending(), 0);
  vault.setForeground(true);
  assert.equal(vault.getSnapshot(), 'locked');
  await assert.rejects(vault.importLegacy(source), hasCode('locked'));
  assert.equal(await vault.unlock(), true);
});

test('automatic lock has a fixed deadline and a timer firing early does not extend it', async () => {
  const fake = mockAdapter();
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock, autoLockMs: 800 });
  await vault.unlock();
  clock.advance(300);
  clock.fireEarly();
  assert.equal(clock.pending(), 1);
  clock.advance(499);
  assert.equal(vault.unlocked, true);
  clock.advance(1);
  assert.equal(vault.getSnapshot(), 'locked');
  assert.equal(fake.closes(), 1);
  assert.equal(clock.pending(), 0);
});

test('a delayed timer still blocks access at the deadline', async () => {
  const fake = mockAdapter();
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock, autoLockMs: 1000 });
  await vault.unlock();
  clock.advance(1000, false);
  await assert.rejects(vault.importLegacy(source), hasCode('locked'));
  assert.equal(fake.writes(), 0);
  assert.equal(vault.getSnapshot(), 'locked');
  assert.equal(clock.pending(), 0);
});

test('a clock moving backwards or becoming invalid revokes the handle and exposes only an error state', async () => {
  for (const delta of [-1, NaN, Infinity]) {
    const fake = mockAdapter();
    const clock = fakeClock();
    const vault = createVault(fake.adapter, { clock });
    await vault.unlock();
    clock.advance(delta, false);
    await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
    assert.equal(vault.getSnapshot(), 'error');
    assert.equal(fake.closes(), 1);
  }
});

test('an interrupted staged import is resumed only after explicit reauthentication on return', async () => {
  const gate = deferred();
  const staged = deferred();
  const fake = mockAdapter({
    async afterCommit(writes) {
      if (writes !== 1) return;
      staged.resolve();
      await gate.promise;
    },
  });
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock, autoLockMs: 1000 });
  await vault.unlock();
  const pending = assert.rejects(vault.importLegacy(source), hasCode('locked'));
  await staged.promise;
  vault.setForeground(false);
  assert.equal(vault.getSnapshot(), 'suspended');
  vault.setForeground(true);
  assert.equal(vault.getSnapshot(), 'locked');
  await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  gate.resolve();
  await pending;
  await vault.unlock();
  assert.equal(await vault.readImportedLegacy(), null);
  await vault.importLegacy(source);
  assert.deepEqual(await vault.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('automatic lock revokes an import waiting before its commit', async () => {
  const gate = deferred();
  const started = deferred();
  const fake = mockAdapter({ async beforeReplace() { started.resolve(); await gate.promise; } });
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock, autoLockMs: 100 });
  await vault.unlock();
  const pending = assert.rejects(vault.importLegacy(source), hasCode('locked'));
  await started.promise;
  clock.advance(100);
  gate.resolve();
  await pending;
  assert.equal(fake.value(), null);
  assert.equal(vault.getSnapshot(), 'locked');
});

test('authentication errors are sanitized and allow an explicit retry', async () => {
  let calls = 0;
  const fake = mockAdapter({ beforeAuthentication() {
    if (++calls === 1) throw new Error('DETALHE FICTÍCIO SENSÍVEL');
  } });
  const vault = createVault(fake.adapter);
  await assert.rejects(vault.unlock(), (error) => hasCode('storage-failed')(error) && !error.cause);
  assert.equal(vault.getSnapshot(), 'error');
  assert.equal(vault.unlocked, false);
  assert.equal(await vault.unlock(), true);
  assert.equal(vault.getSnapshot(), 'unlocked');
});

test('close failure latches the error for the instance, including after foreground return', async () => {
  let calls = 0;
  const vault = createVault({
    async authenticate() {
      calls++;
      return { cycle: openCycle, close() { throw new Error('DETALHE FICTÍCIO DO ADAPTADOR'); } };
    },
  });
  await vault.unlock();
  vault.setForeground(false);
  assert.equal(vault.getSnapshot(), 'suspended');
  vault.setForeground(true);
  assert.equal(vault.getSnapshot(), 'error');
  assert.equal(await vault.unlock(), false);
  assert.equal(calls, 1);
});

test('a lock before the queued authentication stops the adapter from starting', async () => {
  let calls = 0;
  const fake = mockAdapter({ beforeAuthentication() { calls++; } });
  const vault = createVault(fake.adapter);
  const result = vault.unlock();
  vault.lock();
  assert.equal(await result, false);
  assert.equal(calls, 0);
  assert.equal(vault.getSnapshot(), 'locked');
});

test('a late handle that fails to close also revokes the replacement session', async () => {
  const entered = deferred();
  const oldHandle = deferred();
  let calls = 0;
  let closed = 0;
  const vault = createVault({
    async authenticate() {
      if (++calls === 1) {
        entered.resolve();
        return oldHandle.promise;
      }
      return { cycle: openCycle, close() { closed++; } };
    },
  });
  const late = vault.unlock();
  await entered.promise;
  vault.lock();
  assert.equal(await vault.unlock(), true);
  oldHandle.resolve({ close() { throw new Error('FALHA FICTÍCIA DO VÍNCULO ANTIGO'); } });
  assert.equal(await late, false);
  assert.equal(closed, 1);
  assert.equal(vault.getSnapshot(), 'error');
  await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  assert.equal(await vault.unlock(), false);
});

test('competing snapshots allow one verified import and preserve its complete content', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  await vault.unlock();
  const other = { ...fixture, 'custodia:sins': '[]' };
  const results = await Promise.allSettled([
    vault.importLegacy(source),
    vault.importLegacy({ capture: async () => other }),
  ]);
  const winner = results.findIndex((item) => item.status === 'fulfilled');
  assert.ok(winner >= 0);
  const loser = results[1 - winner];
  assert.equal(loser.status, 'rejected');
  assert.equal(hasCode('import-conflict')(loser.reason), true);
  assert.deepEqual(await vault.readImportedLegacy(), winner === 0 ? fixture : other);
  assert.equal(fake.writes(), 2);
});

test('a read already in flight cannot publish at the deadline even if the timer was delayed', async () => {
  const gate = deferred();
  const started = deferred();
  let paused = false;
  const fake = mockAdapter({ async beforeRead() {
    if (paused) { started.resolve(); await gate.promise; }
  } });
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock, autoLockMs: 150 });
  await vault.unlock();
  await vault.importLegacy(source);
  paused = true;
  const read = assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  await started.promise;
  clock.advance(150, false);
  gate.resolve();
  await read;
  assert.equal(vault.getSnapshot(), 'locked');
  assert.equal(fake.closes(), 1);
});

test('the preview cannot start an authenticated discard session', async () => {
  const vault = createVault(null);
  assert.equal(await vault.authenticateForDiscard(), null);
  assert.equal(vault.getSnapshot(), 'unavailable');
});

test('discard reuses the open session but still requires explicit confirmation before any changes', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  await vault.unlock();
  await vault.importLegacy(source);
  const confirmation = await vault.authenticateForDiscard();
  assert.deepEqual(fake.purposes, ['access']);
  assert.equal(fake.closes(), 0);
  assert.equal(vault.unlocked, false);
  assert.equal(vault.getSnapshot(), 'confirming-discard');
  assert.equal(await vault.unlock(), false);
  await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  await assert.rejects(vault.importLegacy(source), hasCode('locked'));
  assert.equal(fake.inspect().phase, 'open');
  confirmation.cancel();
  await assert.rejects(confirmation.confirm(), hasCode('locked'));
  assert.equal(await vault.unlock(), true);
  assert.deepEqual(await vault.readImportedLegacy(), fixture);
});

test('a session too old for the native module asks for authentication again before discarding', async () => {
  const fake = mockAdapter();
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock });
  await vault.unlock();
  clock.advance(29 * 60_000);
  assert.equal(vault.unlocked, true, 'A leitura continua aberta além dos cinco minutos da chave');
  const confirmation = await vault.authenticateForDiscard();
  assert.deepEqual(fake.purposes, ['access', 'access']);
  clock.advance(290_000);
  await assert.rejects(confirmation.confirm(), hasCode('locked'));
  assert.equal(fake.inspect().phase, 'open');
});

test('a cycle that cannot be opened can still be discarded with its own authentication', async () => {
  const fake = mockAdapter();
  const broken = { async authenticate(signal, purpose) {
    const session = await fake.adapter.authenticate(signal, purpose);
    return { ...session, readExamJournal: async () => '{INVÁLIDO' };
  } };
  const vault = createVault(broken);
  await assert.rejects(vault.unlock(), hasCode('storage-failed'));
  await (await vault.authenticateForDiscard()).confirm();
  assert.deepEqual(fake.purposes, ['access', 'access', 'discard']);
  assert.equal(fake.inspect().phase, 'discarded');
});

test('verified discard locks the vault, clears current artifacts and leaves the legacy source intact', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  await vault.unlock();
  await vault.importLegacy(source);
  const confirmation = await vault.authenticateForDiscard();
  await confirmation.confirm();
  assert.equal(vault.getSnapshot(), 'locked');
  assert.equal(vault.unlocked, false);
  assert.equal(fake.value(), null);
  assert.deepEqual(fake.inspect(), { phase: 'discarded', keyAvailable: false, derived: null, keyRemovals: 1 });
  assert.deepEqual(await source.capture(), fixture);
  await assert.rejects(confirmation.confirm(), hasCode('locked'));

  fake.startNextCycle();
  assert.equal(await vault.unlock(), true);
  assert.equal(await vault.readImportedLegacy(), null);
  await assert.rejects(confirmation.confirm(), hasCode('locked'));
  assert.equal(fake.inspect().keyAvailable, true);
  assert.equal(fake.inspect().keyRemovals, 1);
});

test('only one confirmation can run, and cancellation loses effect once the operation has started', async () => {
  const gate = deferred();
  const started = deferred();
  const fake = mockAdapter({ async beforeSeal() { started.resolve(); await gate.promise; } });
  const vault = createVault(fake.adapter);
  const confirmation = await vault.authenticateForDiscard();
  const first = confirmation.confirm();
  await started.promise;
  assert.equal(vault.getSnapshot(), 'discarding');
  assert.equal(await vault.unlock(), false);
  assert.equal(await vault.authenticateForDiscard(), null);
  await assert.rejects(confirmation.confirm(), hasCode('locked'));
  confirmation.cancel();
  assert.equal(vault.getSnapshot(), 'discarding');
  gate.resolve();
  await first;
  assert.equal(fake.inspect().keyRemovals, 1);
});

test('background interruption after sealing blocks the old cycle after reauthentication and restart', async () => {
  const gate = deferred();
  const sealed = deferred();
  let first = true;
  const fake = mockAdapter({ async afterSeal() {
    if (first) { first = false; sealed.resolve(); await gate.promise; }
  } });
  const vault = createVault(fake.adapter);
  await vault.unlock();
  await vault.importLegacy(source);
  const confirmation = await vault.authenticateForDiscard();
  const result = assert.rejects(confirmation.confirm(), hasCode('locked'));
  await sealed.promise;
  assert.equal(fake.inspect().phase, 'discard-pending');
  assert.equal(fake.inspect().keyAvailable, true);
  vault.setForeground(false);
  assert.equal(vault.getSnapshot(), 'suspended');
  gate.resolve();
  await result;
  vault.setForeground(true);
  assert.equal(vault.getSnapshot(), 'discard-pending');

  const restarted = createVault(fake.adapter);
  assert.equal(await restarted.unlock(), false);
  assert.equal(restarted.getSnapshot(), 'discard-pending');
  await assert.rejects(restarted.readImportedLegacy(), hasCode('locked'));
  const resume = await restarted.authenticateForDiscard();
  await resume.confirm();
  assert.equal(fake.inspect().phase, 'discarded');
  assert.equal(fake.inspect().keyRemovals, 1);
});

test('interruption after simulated key removal resumes cleanup without removing the key twice', async () => {
  let first = true;
  const fake = mockAdapter({ afterKeyRemoval() {
    if (first) { first = false; throw new Error('Falha fictícia durante a limpeza'); }
  } });
  const vault = createVault(fake.adapter);
  await vault.unlock();
  await vault.importLegacy(source);
  const confirmation = await vault.authenticateForDiscard();
  await assert.rejects(confirmation.confirm(), hasCode('storage-failed'));
  assert.equal(vault.getSnapshot(), 'error');
  assert.equal(await vault.unlock(), false);
  assert.equal(fake.inspect().phase, 'discard-pending');
  assert.equal(fake.inspect().keyAvailable, false);
  assert.notEqual(fake.inspect().derived, null);
  const resume = await vault.authenticateForDiscard();
  await resume.confirm();
  assert.equal(fake.inspect().keyRemovals, 1);
  assert.equal(fake.inspect().derived, null);
});

test('a delayed autolock before the receipt suppresses success, allowing verified recovery', async () => {
  const gate = deferred();
  const finished = deferred();
  let first = true;
  const fake = mockAdapter({ async afterDiscard() {
    if (first) { first = false; finished.resolve(); await gate.promise; }
  } });
  const clock = fakeClock();
  const vault = createVault(fake.adapter, { clock, autoLockMs: 50 });
  const confirmation = await vault.authenticateForDiscard();
  const result = assert.rejects(confirmation.confirm(), hasCode('locked'));
  await finished.promise;
  assert.equal(fake.inspect().phase, 'discarded');
  clock.advance(50, false);
  gate.resolve();
  await result;
  assert.equal(vault.getSnapshot(), 'discard-pending');
  assert.equal(await vault.unlock(), false);

  const restarted = createVault(fake.adapter);
  assert.equal(await restarted.unlock(), false);
  const recovery = await restarted.authenticateForDiscard();
  await recovery.confirm();
  assert.equal(restarted.getSnapshot(), 'locked');
  assert.equal(fake.inspect().keyRemovals, 1);
});

test('a missing or inconsistent receipt fails closed without leaking adapter exceptions', async () => {
  const invalidReceipts = [null, { cycleId: 'another-cycle', keyUnavailable: true, artifactsCleared: true },
    { cycleId: openCycle.id, keyUnavailable: false, artifactsCleared: true },
    { cycleId: openCycle.id, keyUnavailable: true, artifactsCleared: false }];
  for (const invalid of invalidReceipts) {
    let fail = true;
    const fake = mockAdapter({ mapReceipt(receipt) { return fail ? invalid : receipt; } });
    const vault = createVault(fake.adapter);
    const confirmation = await vault.authenticateForDiscard();
    await assert.rejects(confirmation.confirm(), (error) => hasCode('storage-failed')(error) && !error.cause);
    assert.equal(vault.getSnapshot(), 'error');
    assert.equal(await vault.unlock(), false);
    await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
    fail = false;
    const retry = await vault.authenticateForDiscard();
    await retry.confirm();
    assert.equal(vault.getSnapshot(), 'locked');
  }
});

test('a failed seal does not touch the key and keeps ordinary access closed until resolution', async () => {
  let first = true;
  const fake = mockAdapter({ beforeSeal() {
    if (first) { first = false; throw new Error('Falha fictícia antes de selar'); }
  } });
  const vault = createVault(fake.adapter);
  const confirmation = await vault.authenticateForDiscard();
  await assert.rejects(confirmation.confirm(), hasCode('storage-failed'));
  assert.equal(fake.inspect().phase, 'open');
  assert.equal(fake.inspect().keyRemovals, 0);
  assert.equal(await vault.unlock(), false);
  await (await vault.authenticateForDiscard()).confirm();
  assert.equal(fake.inspect().keyRemovals, 1);
});

test('recovery refuses a different cycle without obtaining permission to discard it', async () => {
  const fake = mockAdapter({ mapReceipt: () => null });
  const vault = createVault(fake.adapter);
  const confirmation = await vault.authenticateForDiscard();
  await assert.rejects(confirmation.confirm(), hasCode('storage-failed'));
  fake.startNextCycle();
  await assert.rejects(vault.authenticateForDiscard(), hasCode('storage-failed'));
  assert.equal(fake.inspect().phase, 'open');
  assert.equal(fake.inspect().keyAvailable, true);
  assert.equal(fake.inspect().keyRemovals, 1);
});

test('invalid lifecycle metadata prevents authorization', async () => {
  for (const cycle of [undefined, { id: '', phase: 'open' }, { id: 'fixture', phase: 'unknown' }]) {
    let closed = 0;
    const vault = createVault({ async authenticate() { return { cycle, close() { closed++; } }; } });
    await assert.rejects(vault.unlock(), hasCode('storage-failed'));
    assert.equal(vault.getSnapshot(), 'error');
    assert.equal(vault.unlocked, false);
    await assert.rejects(vault.authenticateForDiscard(), hasCode('storage-failed'));
    assert.equal(closed, 3, 'Um acesso, a nova tentativa e a sessão própria do descarte');
  }
});

test('foreground loss invalidates an unconfirmed discard, including after fresh access', async () => {
  const fake = mockAdapter();
  const vault = createVault(fake.adapter);
  const confirmation = await vault.authenticateForDiscard();
  vault.setForeground(false);
  vault.setForeground(true);
  assert.equal(await vault.unlock(), true);
  await assert.rejects(confirmation.confirm(), hasCode('locked'));
  confirmation.cancel();
  assert.equal(vault.getSnapshot(), 'unlocked');
  assert.equal(fake.inspect().phase, 'open');
});

test('manual lock during verification suppresses confirmation of a completed discard', async () => {
  const gate = deferred();
  const verifying = deferred();
  const fake = mockAdapter({ async beforeVerification() {
    verifying.resolve();
    await gate.promise;
  } });
  const vault = createVault(fake.adapter);
  const confirmation = await vault.authenticateForDiscard();
  const result = assert.rejects(confirmation.confirm(), hasCode('locked'));
  await verifying.promise;
  assert.equal(fake.inspect().phase, 'discarded');
  vault.lock();
  gate.resolve();
  await result;
  assert.equal(vault.getSnapshot(), 'discard-pending');
  assert.equal(await vault.unlock(), false);
});
