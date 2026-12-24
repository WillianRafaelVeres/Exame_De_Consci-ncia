import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../prayers/load-ts.mjs';

const { createDraft, draftChanges, editIntention, hasChanges, markSaved, reloadDraft } =
  await import('../../src/content/rosaryIntentionsDraft.ts');
const { emptyRosaryIntentions, isRosaryIntentionChanges, ROSARY_INTENTION_LIMIT } =
  await import('../../src/vault/rosaryIntentions.ts');

const stored = () => ({ ...emptyRosaryIntentions(), joyful: ['Família', '', '', '', 'Paz'], glorious: ['', 'Enfermos', '', '', ''] });

test('o rascunho começa vazio ou com as intenções guardadas, sem nada pendente', () => {
  assert.deepEqual(createDraft(null).values, emptyRosaryIntentions());
  const draft = createDraft(stored());
  assert.deepEqual(draft.values, stored());
  assert.equal(hasChanges(draft), false);
  assert.deepEqual(draftChanges(draft), {});
});

test('um único salvamento leva só os grupos alterados, cada um com cinco textos', () => {
  let draft = editIntention(createDraft(stored()), 'joyful', 1, '  Avós ');
  draft = editIntention(draft, 'sorrowful', 4, 'Falecidos');
  const changes = draftChanges(draft);
  assert.deepEqual(changes, { joyful: ['Família', 'Avós', '', '', 'Paz'], sorrowful: ['', '', '', '', 'Falecidos'] });
  assert.ok(isRosaryIntentionChanges(changes));
  assert.deepEqual(draft.values.glorious, stored().glorious);
});

test('apagar o texto remove a intenção e desfazer a edição não deixa pendência', () => {
  const draft = createDraft(stored());
  assert.deepEqual(draftChanges(editIntention(draft, 'joyful', 0, '   ')).joyful, ['', '', '', '', 'Paz']);
  assert.equal(hasChanges(editIntention(editIntention(draft, 'joyful', 0, 'Outra'), 'joyful', 0, 'Família')), false);
  assert.equal(hasChanges(editIntention(draft, 'joyful', 1, ' \n')), false);
});

test('o texto respeita o limite do armazenamento', () => {
  const draft = editIntention(createDraft(null), 'luminous', 2, 'a'.repeat(ROSARY_INTENTION_LIMIT + 50));
  assert.equal(draft.values.luminous[2].length, ROSARY_INTENTION_LIMIT);
  assert.ok(isRosaryIntentionChanges(draftChanges(draft)));
});

test('depois de salvar, só o que foi digitado durante a gravação continua pendente', () => {
  const draft = editIntention(createDraft(null), 'joyful', 0, 'Primeira ');
  const changes = draftChanges(draft);
  assert.equal(hasChanges(markSaved(draft, changes)), false);
  const later = markSaved(editIntention(draft, 'joyful', 1, 'Segunda'), changes);
  assert.deepEqual(draftChanges(later).joyful, ['Primeira', 'Segunda', '', '', '']);
});

test('uma nova leitura atualiza os campos e preserva o texto ainda não salvo', () => {
  const draft = editIntention(createDraft(null), 'joyful', 1, 'Em edição');
  const next = reloadDraft(draft, stored());
  assert.deepEqual(next.values.joyful, ['Família', 'Em edição', '', '', 'Paz']);
  assert.deepEqual(next.values.glorious, stored().glorious);
  assert.deepEqual(Object.keys(draftChanges(next)), ['joyful']);
});
