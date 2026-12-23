import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import '../prayers/load-ts.mjs';
import { createExamFixtureStorage } from './exam-fixture.mjs';

const { VaultOperations } = await import('../../src/vault/operations.ts');
const { createDeviceVaultStorage } = await import('../../src/vault/deviceVaultStorage.ts');

const clock = { now: () => 0, schedule: () => () => {} };
const sample = (text) => [text, '', '', '', ''];

test('intenções são lidas e editadas sem desbloqueio, e grupos omitidos permanecem intactos', async () => {
  const fixture = createExamFixtureStorage();
  const vault = new VaultOperations(fixture, { clock });
  const store = vault.openRosaryIntentions();
  assert.equal(await store.load(), null);
  await Promise.all([
    store.save({ luminous: sample('Intenção fictícia A') }),
    store.save({ joyful: sample('Intenção fictícia B') }),
  ]);
  assert.deepEqual((await store.load()).luminous, sample('Intenção fictícia A'));
  assert.deepEqual((await store.load()).joyful, sample('Intenção fictícia B'));
  assert.equal(fixture.inspect().prompts, 0);
  assert.equal(fixture.inspect().payload, null, 'Intenções ficam fora do diário de exame');
  await assert.rejects(store.save({ sorrowful: ['campo insuficiente'] }), { code: 'invalid-snapshot' });
  await assert.rejects(store.save({ joyful: sample('x'.repeat(281)) }), { code: 'invalid-snapshot' });
  assert.equal(vault.openRosaryIntentions(), store, 'A tela não pode receber um objeto novo a cada renderização');
  vault.setForeground(false);
  assert.deepEqual((await store.load()).joyful, sample('Intenção fictícia B'));
});

test('sem Cofre compatível, as intenções ainda funcionam se o aparelho puder guardá-las', async () => {
  const { open } = createExamFixtureStorage();
  const vault = new VaultOperations(null, { clock, open });
  await vault.openRosaryIntentions().save({ joyful: sample('Intenção fictícia') });
  assert.deepEqual((await vault.openRosaryIntentions().load()).joyful, sample('Intenção fictícia'));
  assert.equal(vault.available, false);
  assert.equal(new VaultOperations(null, { clock }).openRosaryIntentions(), null);
});

test('as intenções da 2.0.2 chegam em qualquer desbloqueio sem substituir o que já foi escrito', async () => {
  const old = { joyful: ['Antiga 1', 'Antiga 2', '', '', ''], luminous: sample('Antiga 3'), sorrowful: sample(''), glorious: sample('') };
  const fixture = createExamFixtureStorage(null, { intentions: JSON.stringify(old) });
  const vault = new VaultOperations(fixture, { clock });
  assert.equal(vault.hasLegacyIntentions(), true);
  await vault.openRosaryIntentions().save({ joyful: sample('Nova 1') });
  await vault.unlock();
  assert.equal(vault.hasLegacyIntentions(), false);
  const merged = await vault.openRosaryIntentions().load();
  assert.deepEqual(merged.joyful, ['Nova 1', 'Antiga 2', '', '', '']);
  assert.deepEqual(merged.luminous, sample('Antiga 3'));
  assert.equal(fixture.inspect().legacyIntentions, null);
  assert.equal(new VaultOperations(fixture, { clock }).hasLegacyIntentions(), false);
});

test('intenções antigas ilegíveis ficam onde estão e não impedem a leitura das anotações', async () => {
  const fixture = createExamFixtureStorage(null, { intentions: '{"formato":"desconhecido"}' });
  const vault = new VaultOperations(fixture, { clock });
  assert.equal(await vault.unlock(), true);
  assert.equal(vault.hasLegacyIntentions(), true);
  assert.deepEqual((await vault.readExamJournal()).entries, []);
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
      assert.deepEqual([id, slot, expected, replacement], ['fixture-id', 'exam', null, 'valor fictício']);
      return true;
    },
  };
  const storage = createDeviceVaultStorage(bridge, () => 'fixture-id');
  const controller = new AbortController();
  const handle = await storage.authenticate(controller.signal, 'access');
  assert.equal(await handle.replaceExamJournal(null, 'valor fictício', controller.signal), true);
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

test('o depósito não passa pela sessão, e a leitura usa a versão devolvida pela ponte', async () => {
  const calls = [];
  const storage = createDeviceVaultStorage({
    isAvailable: () => true,
    hasLegacyIntentions() { throw new Error('contexto ausente'); },
    protectScreen: async () => { throw new Error('sem Activity'); },
    async deposit(...args) { calls.push(['deposit', ...args]); },
    prepare: () => true,
    authenticate: async () => ({ id: 'fixture-cycle', phase: 'open' }),
    revoke() {},
    listDeposits: async (id) => { assert.equal(id, 'fixture-id'); return [{ key: 'a', stamp: '1', payload: 'x' }, { key: 'b', stamp: '2' }]; },
    async removeDeposit(...args) { calls.push(['removeDeposit', ...args]); return true; },
  }, () => 'fixture-id');
  await storage.deposit('exam-1', 'texto fictício');
  assert.equal(storage.hasLegacyIntentions(), false);
  storage.protectScreen();
  const { signal } = new AbortController();
  const session = await storage.authenticate(signal, 'access');
  assert.deepEqual(await session.readDeposits(signal), [{ key: 'a', stamp: '1', payload: 'x' }, { key: 'b', stamp: '2', payload: null }]);
  await session.removeDeposit('a', '1', signal);
  assert.deepEqual(calls, [['deposit', 'exam-1', 'texto fictício'], ['removeDeposit', 'fixture-id', 'a', '1']]);
});

// O Kotlin não compila neste ambiente. Estas conferências pegam os desencontros que só apareceriam no aparelho.
const kotlin = new URL('../../modules/brisa-vault/android/src/main/java/expo/modules/brisavault/', import.meta.url);
const kotlinSource = (name) => readFile(new URL(name, kotlin), 'utf8');

test('cada função da ponte em TypeScript existe no módulo nativo com o mesmo número de argumentos', async () => {
  const bridge = (await readFile(new URL('../../src/vault/deviceVaultStorage.ts', import.meta.url), 'utf8'))
    .match(/export interface DeviceVaultBridge \{([\s\S]*?)\n\}/)[1];
  const module = await kotlinSource('BrisaVaultModule.kt');
  const declared = [...bridge.matchAll(/^  (\w+)\((.*?)\): (Promise<)?/gm)];
  assert.equal(declared.length, 17);
  for (const [, name, args, asynchronous] of declared) {
    const found = module.match(new RegExp('\\b(AsyncFunction|Function)\\("' + name + '"\\) \\{(?: ([^\\n]*?) ->)?'));
    assert.ok(found, name);
    assert.equal(found[1], asynchronous ? 'AsyncFunction' : 'Function', name);
    const parameters = (found[2] ?? '').split(',').filter((part) => part.trim() && !part.includes('promise'));
    assert.equal(parameters.length, args.split(',').filter((part) => part.trim()).length, name);
  }
});

test('ler e remover depósitos exige sessão autenticada; gravar, não', async () => {
  const module = await kotlinSource('BrisaVaultModule.kt');
  const body = (name) => module.match(new RegExp('AsyncFunction\\("' + name + '"\\) \\{([\\s\\S]*?)\\n    \\}'))[1];
  for (const name of ['listDeposits', 'removeDeposit', 'clearIntentions']) assert.match(body(name), /withSession\(requestId, "access"\)/, name);
  for (const name of ['deposit', 'readOpen', 'replaceOpen']) assert.doesNotMatch(body(name), /requestId|withSession/, name);
  assert.match(body('seal'), /VaultDeposits\(applicationContext\(\)\)\.clear/);
});

test('as chaves e pastas novas não interferem nas conferências do ciclo da 2.0.2', async () => {
  const names = (await readdir(kotlin)).filter((name) => name.endsWith('.kt'));
  assert.deepEqual(names.sort(), ['BrisaVaultModule.kt', 'OpenStore.kt', 'VaultDeposits.kt', 'VaultDisk.kt']);
  const [deposits, open, disk] = await Promise.all(['VaultDeposits.kt', 'OpenStore.kt', 'VaultDisk.kt'].map(kotlinSource));
  assert.match(disk, /"brisa-vault-v1"/);
  assert.match(disk, /aliasPrefix = "brisa\.vault\.v1\."/);
  for (const source of [deposits, open]) assert.doesNotMatch(source, /brisa-vault-v1|brisa\.vault\.v1/);
  assert.match(deposits, /setUserAuthenticationRequired\(true\)/);
  assert.match(deposits, /setUserAuthenticationParameters\(VAULT_AUTH_SECONDS, ANDROID_KEY_AUTH\)/);
  assert.match(deposits, /OAEPParameterSpec\("SHA-256", "MGF1", MGF1ParameterSpec\.SHA1/);
  assert.equal(deposits.match(/(?:\.init|wrapper\.init)\(Cipher\.(?:EN|DE)CRYPT_MODE, [^\n]*DEPOSIT_OAEP\)/g).length, 3);
  assert.doesNotMatch(open, /setUserAuthentication/);
  // Os depósitos saem antes do selo; um descarte retomado não alcança os depósitos novos.
  assert.match(disk, /if \(cycle\.phase == "open"\) \{\s*clearDeposits\(\)\s*writeMarker\(cycle\.copy\(phase = "discard-pending"\), commit\)/);
});
