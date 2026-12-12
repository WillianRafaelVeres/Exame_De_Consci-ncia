import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VAULT_PERSISTENCE_AVAILABLE, isPublicStorageKey } from '../../src/vault/availability.ts';
import { VaultOperationError, VaultOperations } from '../../src/vault/operations.ts';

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

// Deliberately only a memory test double. No app code imports this file.
function mockAdapter({ beforeAuthentication, beforeRead, beforeReplace, afterCommit, deny = false } = {}) {
  let value = null;
  let writes = 0;
  let closes = 0;
  const adapter = {
    async authenticate(signal) {
      await beforeAuthentication?.();
      if (deny) return null;
      let closed = false;
      const active = (operationSignal) => {
        assert.equal(operationSignal, signal);
        if (closed || signal.aborted) throw new Error('revoked');
      };

      return {
        close() {
          if (closed) return;
          closed = true;
          closes++;
        },
        async readImport(operationSignal) {
          active(operationSignal);
          await beforeRead?.(value);
          active(operationSignal);
          return value;
        },
        async replaceImport(expected, replacement, operationSignal) {
          active(operationSignal);
          await beforeReplace?.();
          active(operationSignal);
          if (value !== expected) return false;
          value = replacement;
          writes++;
          await afterCommit?.(writes);
          return true;
        },
      };
    },
  };

  return { adapter, value: () => value, writes: () => writes, closes: () => closes };
}

test('Expo preview denies private and unknown keys at the storage boundary', () => {
  assert.equal(VAULT_PERSISTENCE_AVAILABLE, false);
  for (const key of [
    ...Object.keys(fixture),
    'custodia:vaultPinHash',
    'custodia:setting:vault_biometric_enabled',
    'custodia:setting:vault_auto_lock_minutes',
    'custodia:setting:exam_profile',
    'custodia:breviario:rezadas',
    'future:unclassified',
  ]) assert.equal(isPublicStorageKey(key), false, key);
  for (const key of ['brisa:preferences', 'custodia:breviario:db', 'custodia:breviario:prefs', 'custodia:prayers']) {
    assert.equal(isPublicStorageKey(key), true, key);
  }
});

test('locked or denied sessions never capture the legacy source', async () => {
  const fake = mockAdapter({ deny: true });
  const vault = new VaultOperations(fake.adapter);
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
  const vault = new VaultOperations(fake.adapter);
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
  const vault = new VaultOperations(fake.adapter);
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
  const vault = new VaultOperations(fake.adapter);
  const partialHistory = { ...fixture, 'custodia:confessions': null };
  await vault.unlock();
  await vault.importLegacy({ capture: async () => partialHistory });
  assert.deepEqual(await vault.readImportedLegacy(), partialHistory);
});

test('interruption after staging keeps the copy invisible and allows resumption', async () => {
  const fake = mockAdapter({
    afterCommit(writes) { if (writes === 1) throw new Error('interrupt after durable stage'); },
  });
  const before = new VaultOperations(fake.adapter);
  await before.unlock();
  await assert.rejects(before.importLegacy(source), hasCode('storage-failed'));
  assert.equal(await before.readImportedLegacy(), null);
  before.lock();

  const after = new VaultOperations(fake.adapter);
  await after.unlock();
  await after.importLegacy(source);
  assert.deepEqual(await after.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('interruption after promotion is recovered without duplicating writes', async () => {
  const fake = mockAdapter({
    afterCommit(writes) { if (writes === 2) throw new Error('interrupt after durable promotion'); },
  });
  const before = new VaultOperations(fake.adapter);
  await before.unlock();
  await assert.rejects(before.importLegacy(source), hasCode('storage-failed'));
  before.lock();

  const after = new VaultOperations(fake.adapter);
  await after.unlock();
  await after.importLegacy(source);
  assert.deepEqual(await after.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('simultaneous imports of the same snapshot are idempotent', async () => {
  const fake = mockAdapter();
  const vault = new VaultOperations(fake.adapter);
  await vault.unlock();
  await Promise.all([vault.importLegacy(source), vault.importLegacy(source)]);
  assert.deepEqual(await vault.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('a changed source never replaces an existing import', async () => {
  const fake = mockAdapter();
  const vault = new VaultOperations(fake.adapter);
  await vault.unlock();
  await vault.importLegacy(source);
  const different = { capture: async () => ({ ...fixture, 'custodia:sins': '[]' }) };
  await assert.rejects(vault.importLegacy(different), hasCode('import-conflict'));
  assert.deepEqual(await vault.readImportedLegacy(), fixture);
  assert.equal(fake.writes(), 2);
});

test('locking while authentication is pending discards and closes a late handle', async () => {
  const gate = deferred();
  const fake = mockAdapter({ beforeAuthentication: () => gate.promise });
  const vault = new VaultOperations(fake.adapter);
  const result = vault.unlock();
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
  const vault = new VaultOperations(fake.adapter);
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
  const vault = new VaultOperations(fake.adapter);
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
  const vault = new VaultOperations(fake.adapter);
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
  const vault = new VaultOperations({
    async authenticate() {
      return { close() {}, readImport: () => gate.promise };
    },
  });
  await vault.unlock();
  const result = assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
  gate.resolve(verified);
  queueMicrotask(() => vault.lock());
  await result;
});

test('an adapter close failure leaves the session locked and sanitizes the error', async () => {
  const vault = new VaultOperations({
    async authenticate() {
      return { close() { throw new Error('DETALHE FICTÍCIO DO ADAPTADOR'); } };
    },
  });
  await vault.unlock();
  assert.throws(() => vault.lock(), hasCode('storage-failed'));
  assert.equal(vault.unlocked, false);
  await assert.rejects(vault.readImportedLegacy(), hasCode('locked'));
});
