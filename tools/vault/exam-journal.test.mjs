import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../prayers/load-ts.mjs';
import { createExamFixtureStorage } from './exam-fixture.mjs';

const { VaultOperations } = await import('../../src/vault/operations.ts');
const { ExamRecorder } = await import('../../src/vault/examRecorder.ts');
const { decodeExamJournal, lastDailyExamDate, mergeLegacyProfile, pendingExamPurpose } = await import('../../src/vault/examJournal.ts');
const { decodeExamDeposit, encodeExamDeposit } = await import('../../src/vault/examDeposits.ts');
const { buildExamEntry, emptySection, groupExamNotes, questionsForExam } = await import('../../src/content/privateExam.ts');
const { commandmentExam } = await import('../../src/data/examContent.ts');

const profile = { vocation: 'consecrated', hasChildren: false };
const first = {
  id: 'fictitious-1', date: '2026-12-11', mode: 'daily', purpose: 'Propósito fictício',
  sections: [{ sourceId: 'commandment_1', marks: ['c1_sem_tempo'], note: 'Anotação de teste', forConfession: true }],
};
const second = { ...first, id: 'fictitious-2', date: '2026-12-12', mode: 'confession', purpose: '' };
// Diário no formato gravado pela versão 2.0.2, sem nenhum campo novo.
const oldJournal = { version: 1, profile, entries: [first] };
const intentions = (joyful) => ({
  joyful: [joyful, '', '', '', ''], luminous: ['', '', '', '', ''], sorrowful: ['', '', '', '', ''], glorious: ['', '', '', '', ''],
});
const clock = { now: () => 0, schedule: () => () => {} };
const openVault = (fake, options = {}) => new VaultOperations(fake, { clock, ...options });
const count = (value) => Object.keys(value).length;

test('um exame é gravado com o Cofre bloqueado e aparece depois de um desbloqueio', async () => {
  const fake = createExamFixtureStorage(oldJournal);
  const vault = openVault(fake);
  await vault.saveExam(second, { purposeId: first.id, value: 'kept' });
  assert.equal(vault.getSnapshot(), 'locked');
  assert.equal(fake.inspect().prompts, 0, 'Anotar não pede senha');
  assert.equal(count(fake.inspect().deposits), 1);
  assert.deepEqual(JSON.parse(fake.inspect().payload), oldJournal);
  await assert.rejects(vault.readExamJournal(), { code: 'locked' });

  const reopened = openVault(fake);
  assert.equal(await reopened.unlock(), true);
  const journal = await reopened.readExamJournal();
  assert.deepEqual(journal.entries.map(({ id }) => id), [first.id, second.id]);
  assert.equal(journal.entries[0].review, 'kept');
  assert.deepEqual(journal.profile, profile);
  assert.deepEqual(JSON.parse(fake.inspect().payload), journal, 'O diário recebe o depósito de forma durável');
  assert.equal(count(fake.inspect().deposits), 0);
  assert.equal(pendingExamPurpose(journal, '2026-12-13'), null);
});

test('gravações seguidas do mesmo exame valem pela última e não duplicam', async () => {
  const fake = createExamFixtureStorage();
  const vault = openVault(fake);
  await Promise.all([
    vault.saveExam({ ...first, unfinished: true, sections: [] }),
    vault.saveExam({ ...first, unfinished: true }),
    vault.saveExam(first),
  ]);
  assert.equal(count(fake.inspect().deposits), 1);
  await vault.unlock();
  assert.deepEqual((await vault.readExamJournal()).entries, [first]);
});

test('uma interrupção entre gravar o diário e remover o depósito não duplica nem perde', async () => {
  const fake = createExamFixtureStorage(oldJournal);
  await openVault(fake).saveExam(second);
  let interrupt = true;
  const interrupted = { ...fake, async authenticate(...args) {
    const session = await fake.authenticate(...args);
    return { ...session, async removeDeposit(...remove) {
      if (interrupt) throw new Error('Processo encerrado na simulação');
      return session.removeDeposit(...remove);
    } };
  } };
  const opened = openVault(interrupted);
  assert.equal(await opened.unlock(), true, 'O diário já está gravado: a abertura não falha');
  assert.equal((await opened.readExamJournal()).entries.length, 2);
  assert.equal(JSON.parse(fake.inspect().payload).entries.length, 2);
  assert.equal(count(fake.inspect().deposits), 1);

  interrupt = false;
  const vault = openVault(interrupted);
  await vault.unlock();
  assert.equal((await vault.readExamJournal()).entries.length, 2);
  assert.equal(count(fake.inspect().deposits), 0);
});

test('um depósito regravado durante a leitura não é removido e aparece na mesma sessão', async () => {
  const fake = createExamFixtureStorage();
  const newer = { ...first, sections: [{ ...first.sections[0], note: 'Versão mais nova' }] };
  let vault;
  const racing = { ...fake, async authenticate(...args) {
    const session = await fake.authenticate(...args);
    return { ...session, async readDeposits(signal) {
      const deposits = await session.readDeposits(signal);
      await vault.saveExam(newer);
      return deposits;
    } };
  } };
  vault = openVault(racing);
  await vault.saveExam(first);
  await vault.unlock();
  assert.deepEqual((await vault.readExamJournal()).entries, [newer]);
  assert.equal(count(fake.inspect().deposits), 1, 'A versão nova espera o próximo desbloqueio');
});

test('com o Cofre aberto, o que é gravado aparece na leitura sem nova autenticação', async () => {
  const fake = createExamFixtureStorage(oldJournal);
  let time = 0;
  const vault = openVault(fake, { clock: { now: () => time, schedule: () => () => {} } });
  await vault.unlock();
  time = 20 * 60_000;
  await vault.saveExam(second);
  assert.equal((await vault.readExamJournal()).entries.length, 2);
  assert.equal(fake.inspect().prompts, 1);
  vault.setForeground(false);
  vault.setForeground(true);
  await assert.rejects(vault.readExamJournal(), { code: 'locked' });
});

test('um depósito ilegível fica guardado, é contado e não impede a leitura dos demais', async () => {
  const fake = createExamFixtureStorage();
  await fake.deposit('exam-danificado', null);
  const vault = openVault(fake);
  await vault.saveExam(first);
  await vault.unlock();
  assert.deepEqual((await vault.readExamJournal()).entries, [first]);
  assert.equal(vault.getUnreadableCount(), 1);
  assert.deepEqual(Object.keys(fake.inspect().deposits), ['exam-danificado']);
});

test('registros inválidos e falhas do aparelho são recusados sem fingir que gravaram', async () => {
  const fake = createExamFixtureStorage();
  const vault = openVault(fake);
  await assert.rejects(vault.saveExam({ ...first, date: '2026-02-30' }), { code: 'invalid-snapshot' });
  await assert.rejects(vault.saveExam({ ...first, sections: [{ ...first.sections[0], marks: ['duplicate', 'duplicate'] }] }), { code: 'invalid-snapshot' });
  assert.equal(count(fake.inspect().deposits), 0);
  fake.update({ failDeposits: true });
  await assert.rejects(vault.saveExam(first), { code: 'storage-failed' });
  fake.update({ failDeposits: false });
  await vault.saveExam(first);
  assert.equal(count(fake.inspect().deposits), 1, 'Uma falha não trava as gravações seguintes');
  await assert.rejects(new VaultOperations(null, { clock }).saveExam(first), { code: 'storage-failed' });
});

test('o primeiro desbloqueio entrega o diário da 2.0.2 às preferências e uma falha ali não bloqueia a leitura', async () => {
  const fake = createExamFixtureStorage(oldJournal);
  const received = [];
  const vault = openVault(fake, { onOpen: async (journal) => {
    received.push(journal);
    throw new Error('Falha fictícia nas preferências');
  } });
  assert.equal(await vault.unlock(), true);
  assert.deepEqual(received[0].profile, profile);
  assert.equal(lastDailyExamDate(received[0]), '2026-12-11');
  assert.equal(pendingExamPurpose(received[0], '9999-12-31').date, '2026-12-11');
});

test('registrar logo após atualizar resgata as intenções, apaga o período e abre um novo', async () => {
  const fake = createExamFixtureStorage(oldJournal, { intentions: JSON.stringify(intentions('Intenção antiga')) });
  let migrated = null;
  const vault = openVault(fake, { onOpen: async (journal) => { migrated = journal.profile; } });
  await vault.saveExam(second);
  const confirmation = await vault.authenticateForDiscard();
  assert.equal(fake.inspect().prompts, 1, 'Uma só autenticação para registrar');
  assert.deepEqual(migrated, profile);
  assert.deepEqual(JSON.parse(fake.inspectIntentions()), intentions('Intenção antiga'));
  await assert.rejects(vault.readExamJournal(), { code: 'locked' });
  await confirmation.confirm();
  assert.equal(fake.inspect().payload, null);
  assert.equal(count(fake.inspect().deposits), 0);
  assert.deepEqual(JSON.parse(fake.inspectIntentions()), intentions('Intenção antiga'), 'Registrar não apaga intenções');

  const next = { ...first, id: 'fictitious-3', date: '2026-12-20' };
  await vault.saveExam(next);
  assert.equal(await vault.unlock(), true);
  assert.equal(fake.inspect().cycle, 2);
  assert.deepEqual((await vault.readExamJournal()).entries, [next]);
});

test('depósitos feitos depois de um registro interrompido pertencem ao período seguinte', async () => {
  const fake = createExamFixtureStorage(oldJournal);
  let interrupt = true;
  const interrupted = { ...fake, async authenticate(...args) {
    const session = await fake.authenticate(...args);
    return { ...session, async completeCycleDiscard(signal) {
      if (interrupt) throw new Error('Interrupção fictícia');
      return session.completeCycleDiscard(signal);
    } };
  } };
  const vault = openVault(interrupted);
  await vault.saveExam(second);
  await assert.rejects((await vault.authenticateForDiscard()).confirm(), { code: 'storage-failed' });
  assert.equal(fake.inspect().phase, 'discard-pending');

  interrupt = false;
  const restarted = openVault(interrupted);
  const next = { ...first, id: 'fictitious-3', date: '2026-12-20' };
  await restarted.saveExam(next);
  await (await restarted.authenticateForDiscard()).confirm();
  await restarted.unlock();
  assert.deepEqual((await restarted.readExamJournal()).entries, [next]);
});

test('o diário da 2.0.2 continua legível e o exame interrompido não conta como feito', () => {
  assert.deepEqual(decodeExamJournal(JSON.stringify(oldJournal)), oldJournal);
  const unfinished = { ...first, id: 'fictitious-4', date: '2026-12-14', unfinished: true };
  const journal = decodeExamJournal(JSON.stringify({ ...oldJournal, entries: [first, unfinished], futuro: 1 }));
  assert.equal(journal.entries.length, 2);
  assert.equal(lastDailyExamDate(journal), '2026-12-11');
  assert.equal(decodeExamDeposit('{"version":1}'), null);
  assert.equal(decodeExamDeposit('texto'), null);
  const deposit = { savedAt: 1, entry: unfinished, review: { purposeId: first.id, value: 'partly' } };
  assert.deepEqual(decodeExamDeposit(encodeExamDeposit(deposit)), deposit);
});

test('o gravador do exame mantém a última versão e tenta de novo depois de uma falha', async () => {
  const saved = [];
  let fail = true;
  let release;
  const recorder = new ExamRecorder(async (entry) => {
    if (fail) throw new Error('Falha fictícia');
    if (entry.purpose === 'A') await new Promise((resolve) => { release = resolve; });
    saved.push(entry.purpose);
  });
  await recorder.flush();
  recorder.update({ ...first, purpose: 'A' });
  await assert.rejects(recorder.flush(), /Falha fictícia/);
  fail = false;
  const running = recorder.flush();
  await new Promise(setImmediate);
  recorder.update({ ...first, purpose: 'B' });
  recorder.update({ ...first, purpose: 'C' });
  assert.equal(recorder.flush(), running);
  release();
  await running;
  await recorder.flush();
  assert.deepEqual(saved, ['A', 'C']);
});

test('o exame guarda só o que foi preenchido e o exame para a confissão leva tudo', () => {
  const base = { id: 'fictitious-5', date: '2026-12-15', purpose: ' Propósito ', sections: [
    { ...emptySection('commandment_1'), marks: ['c1_sem_tempo'], note: ' Nota ' },
    { ...emptySection('commandment_2'), note: '  ' },
    { ...emptySection('commandment_3'), note: 'Reservada', forConfession: false },
  ] };
  const daily = buildExamEntry({ ...base, mode: 'daily', finished: true });
  assert.deepEqual(daily.sections.map(({ sourceId, note, forConfession }) => [sourceId, note, forConfession]),
    [['commandment_1', 'Nota', true], ['commandment_3', 'Reservada', false]]);
  assert.equal(daily.purpose, 'Propósito');
  assert.equal('unfinished' in daily, false);
  const confession = buildExamEntry({ ...base, mode: 'confession', finished: false });
  assert.equal(confession.sections.every(({ forConfession }) => forConfession), true);
  assert.equal(confession.unfinished, true);
});

test('as anotações agrupam marcações repetidas por dia e separam o que não vai para a confissão', () => {
  const kept = { ...first, id: 'fictitious-3', sections: [{ ...first.sections[0], forConfession: false, note: 'Não compartilhar' }] };
  const sameDay = { ...first, id: 'fictitious-6' };
  const entries = [first, second, kept, sameDay];
  const texts = (scope) => groupExamNotes(entries, scope).flatMap(({ items }) => items.map(({ text }) => text));
  const notes = groupExamNotes(entries, 'confession');
  assert.equal(notes.length, 1);
  assert.equal(notes[0].items.find(({ text }) => text === 'Anotação de teste').count, 2);
  assert.equal(texts('confession').includes('Não compartilhar'), false);
  assert.equal(texts('all').includes('Não compartilhar'), true);
  assert.equal(texts('other').includes('Não compartilhar'), true);
  assert.equal(texts('other').includes('Anotação de teste'), false);
  assert.equal(questionsForExam(commandmentExam[0], profile).some(({ id }) => id === 'c1_votos'), true);
  assert.equal(questionsForExam(commandmentExam[0], null).some(({ id }) => id === 'c1_votos'), false);
});

test('registrar avisa quando as intenções da 2.0.2 não puderam ser trazidas', async () => {
  const fake = createExamFixtureStorage(oldJournal, { intentions: JSON.stringify(intentions('Intenção antiga')) });
  fake.open.readIntentions = async () => { throw new Error('Falha fictícia do armazenamento aberto'); };
  const vault = openVault(fake);
  const confirmation = await vault.authenticateForDiscard();
  assert.equal(confirmation.losesIntentions, true, 'A tela precisa avisar antes de apagar');
  assert.notEqual(fake.inspect().legacyIntentions, null, 'Nada é apagado antes da confirmação');
  confirmation.cancel();
  assert.equal(vault.hasLegacyIntentions(), true);
});

test('registrar depois de trazer as intenções não tem aviso de perda', async () => {
  const fake = createExamFixtureStorage(oldJournal, { intentions: JSON.stringify(intentions('Intenção antiga')) });
  const confirmation = await openVault(fake).authenticateForDiscard();
  assert.equal(confirmation.losesIntentions, false);
  confirmation.cancel();
});

test('o estilo de vida antigo completa uma resposta parcial sem passar por cima dela', () => {
  const old = { vocation: 'married', hasChildren: true };
  assert.deepEqual(mergeLegacyProfile(null, old), old);
  assert.deepEqual(mergeLegacyProfile({ vocation: null, hasChildren: true }, { vocation: 'married', hasChildren: false }),
    { vocation: 'married', hasChildren: true });
  assert.deepEqual(mergeLegacyProfile({ vocation: 'single', hasChildren: false }, { vocation: 'married', hasChildren: false }),
    { vocation: 'single', hasChildren: false });
});
