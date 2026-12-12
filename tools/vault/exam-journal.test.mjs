import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../prayers/load-ts.mjs';
import { createExamFixtureStorage } from './exam-fixture.mjs';

const { VaultOperations } = await import('../../src/vault/operations.ts');
const { pendingExamPurpose } = await import('../../src/vault/examJournal.ts');
const { groupExamNotes, questionsForExam } = await import('../../src/content/privateExam.ts');
const { commandmentExam } = await import('../../src/data/examContent.ts');

const profile = { vocation: 'consecrated', hasChildren: false };
const first = {
  id: 'fictitious-1', date: '2026-12-11', mode: 'daily', purpose: 'Propósito fictício',
  sections: [{ sourceId: 'commandment_1', marks: ['c1_sem_tempo'], note: 'Anotação de teste', forConfession: true }],
};
const second = { ...first, id: 'fictitious-2', date: '2026-12-12', mode: 'confession', purpose: '' };
const clock = { now: () => 0, schedule: () => () => {} };

test('authenticated profile and atomic submissions preserve both concurrent exams and a purpose review', async () => {
  const fake = createExamFixtureStorage();
  const vault = new VaultOperations(fake, { clock });
  await vault.unlock();
  await Promise.all([vault.saveExamProfile(profile), vault.saveExam(first)]);
  await Promise.all([
    vault.saveExam(second, { purposeId: first.id, value: 'kept' }),
    vault.saveExam(second, { purposeId: first.id, value: 'kept' }),
  ]);
  const journal = await vault.readExamJournal();
  assert.deepEqual(journal.profile, profile);
  assert.equal(journal.entries.length, 2);
  assert.equal(journal.entries.find(({ id }) => id === first.id).review, 'kept');
  assert.equal(await vault.isDailyExamComplete('2026-12-11'), true);
  assert.equal(await vault.isDailyExamComplete('2026-12-12'), false);
  assert.equal(fake.inspect().writes, 3);
  assert.equal(pendingExamPurpose(journal, '2026-12-13'), null);
});

test('invalid records and closed sessions do not write data', async () => {
  const fake = createExamFixtureStorage();
  const vault = new VaultOperations(fake, { clock });
  await assert.rejects(vault.saveExam(first), { code: 'locked' });
  await vault.unlock();
  await assert.rejects(vault.saveExam({ ...first, date: '2026-02-30' }), { code: 'invalid-snapshot' });
  await assert.rejects(vault.saveExam({ ...first, sections: [{ ...first.sections[0], marks: ['duplicate', 'duplicate'] }] }), { code: 'invalid-snapshot' });
  vault.lock();
  await assert.rejects(vault.readExamJournal(), { code: 'locked' });
  assert.equal(fake.inspect().writes, 0);
});

test('private notes group repeated markings and exclude sections not opted in for confession', () => {
  const exclusion = { ...second, id: 'fictitious-3', sections: [{ ...second.sections[0], forConfession: false, note: 'Não compartilhar' }] };
  const notes = groupExamNotes([first, second, exclusion], true);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].items.find(({ text }) => text === 'Anotação de teste').count, 2);
  assert.equal(notes[0].items.some(({ text }) => text === 'Não compartilhar'), false);
  assert.equal(groupExamNotes([first, second, exclusion], false)[0].items.some(({ text }) => text === 'Não compartilhar'), true);
  assert.equal(questionsForExam(commandmentExam[0], profile).some(({ id }) => id === 'c1_votos'), true);
  assert.equal(questionsForExam(commandmentExam[0], null).some(({ id }) => id === 'c1_votos'), false);
});

test('discard and a subsequent access request never expose simulated journal contents', async () => {
  const fake = createExamFixtureStorage();
  const vault = new VaultOperations(fake, { clock });
  await vault.unlock();
  const generationBefore = vault.getAccessGeneration();
  await vault.saveExam(first);
  const confirmation = await vault.authenticateForDiscard();
  assert.equal(vault.getAccessGeneration(), 0);
  await assert.rejects(vault.readExamJournal(), { code: 'locked' });
  await confirmation.confirm();
  assert.equal(fake.inspect().payload, null);
  assert.equal(await vault.unlock(), false);
  assert.ok(generationBefore > 0);
});
