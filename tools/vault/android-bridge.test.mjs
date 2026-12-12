import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../prayers/load-ts.mjs';
import { createExamFixtureStorage } from './exam-fixture.mjs';

const { VaultOperations } = await import('../../src/vault/operations.ts');
const { createDeviceVaultStorage } = await import('../../src/vault/deviceVaultStorage.ts');

const clock = { now: () => 0, schedule: () => () => {} };
const sample = (text) => [text, '', '', '', ''];

test('intenções pertencem à geração e ao ciclo, e grupos omitidos permanecem intactos', async () => {
  const fixture = createExamFixtureStorage();
  const vault = new VaultOperations(fixture, { clock });
  assert.equal(vault.openRosaryIntentions(0), null);
  await vault.unlock();
  const generation = vault.getAccessGeneration();
  const store = vault.openRosaryIntentions(generation);
  assert.equal(await store.load(), null);
  await Promise.all([
    store.save({ luminous: sample('Intenção fictícia A') }),
    store.save({ joyful: sample('Intenção fictícia B') }),
  ]);
  assert.deepEqual((await store.load()).luminous, sample('Intenção fictícia A'));
  assert.deepEqual((await store.load()).joyful, sample('Intenção fictícia B'));
  assert.equal(fixture.inspect().payload, null, 'Intenções ficam fora do diário de exame');
  await assert.rejects(store.save({ sorrowful: ['campo insuficiente'] }), { code: 'invalid-snapshot' });
  await assert.rejects(store.save({ joyful: sample('x'.repeat(281)) }), { code: 'invalid-snapshot' });

  vault.setForeground(false);
  vault.setForeground(true);
  await vault.unlock();
  assert.equal(vault.openRosaryIntentions(generation), null);
  await assert.rejects(store.load(), { code: 'locked' });
  await assert.rejects(store.save({ luminous: sample('Intenção fictícia tardia') }), { code: 'locked' });
  await (await vault.authenticateForDiscard()).confirm();
  assert.equal(fixture.inspectIntentions(), null);
  assert.equal(await vault.unlock(), false);
});

test('o adaptador ausente ou indisponível não inicia autenticação nem armazenamento', () => {
  const bridge = { isAvailable: () => false, authenticate: () => assert.fail('ponte inativa') };
  assert.equal(createDeviceVaultStorage(bridge, () => 'fixture-id'), null);
});

test('revogação durante a autenticação descarta a sessão retornada depois', async () => {
  let release;
  const replies = new Promise((resolve) => { release = resolve; });
  const revoked = [];
  const bridge = {
    isAvailable: () => true,
    prepare: () => true,
    authenticate(id, purpose) { assert.deepEqual([id, purpose], ['fixture-id', 'access']); return replies; },
    revoke(id) { revoked.push(id); },
  };
  const storage = createDeviceVaultStorage(bridge, () => 'fixture-id');
  const controller = new AbortController();
  const session = storage.authenticate(controller.signal, 'access');
  controller.abort();
  release({ id: 'fixture-cycle', phase: 'open' });
  assert.equal(await session, null);
  assert.deepEqual(revoked, ['fixture-id']);
});

test('a ponte usa somente o identificador da sessão e os compartimentos previstos', async () => {
  const calls = [];
  let release;
  const result = new Promise((resolve) => { release = resolve; });
  const bridge = {
    isAvailable: () => true,
    prepare: () => true,
    async authenticate() { return { id: 'fixture-cycle', phase: 'open' }; },
    revoke(id) { calls.push(['revoke', id]); },
    read(id, slot) { calls.push(['read', id, slot]); return result; },
    async replace(id, slot, expected, replacement) {
      assert.deepEqual([id, slot, expected, replacement], ['fixture-id', 'intentions', null, 'valor fictício']);
      return true;
    },
  };
  const storage = createDeviceVaultStorage(bridge, () => 'fixture-id');
  const controller = new AbortController();
  const handle = await storage.authenticate(controller.signal, 'access');
  assert.equal(await handle.replaceRosaryIntentions(null, 'valor fictício', controller.signal), true);
  await assert.rejects(handle.readImport(new AbortController().signal), /vault-closed/);
  const pending = assert.rejects(handle.readRosaryIntentions(controller.signal), /vault-operation-failed/);
  controller.abort();
  release('valor fictício tardio');
  await pending;
  handle.close();
  await assert.rejects(handle.readRosaryIntentions(controller.signal), /vault-closed/);
  assert.deepEqual(calls, [['read', 'fixture-id', 'intentions'], ['revoke', 'fixture-id']]);
});

test('cancelamento antes da fila nativa impede a abertura da autenticação', async () => {
  const controller = new AbortController();
  const revoked = [];
  const storage = createDeviceVaultStorage({
    isAvailable: () => true,
    prepare() { controller.abort(); return true; },
    authenticate: () => assert.fail('Não deve abrir o diálogo cancelado'),
    revoke(id) { revoked.push(id); },
  }, () => 'fixture-id');
  assert.equal(await storage.authenticate(controller.signal, 'access'), null);
  assert.deepEqual(revoked, ['fixture-id']);
});
