import {
  emptyRosaryIntentions, ROSARY_INTENTION_LIMIT, type RosaryIntentionChanges, type RosaryIntentions,
} from '../vault/rosaryIntentions';
import type { RosaryMysteryKey } from './rosary';

/** O que está guardado no aparelho e o que está escrito nos campos, para todos os grupos de mistérios. */
export type IntentionsDraft = { readonly saved: RosaryIntentions; readonly values: RosaryIntentions };

const groups = Object.keys(emptyRosaryIntentions()) as RosaryMysteryKey[];
const clean = (text: string) => text.trim();

function mapGroups(change: (group: RosaryMysteryKey) => string[]): RosaryIntentions {
  return Object.fromEntries(groups.map((group) => [group, change(group)])) as RosaryIntentions;
}

export function createDraft(loaded: RosaryIntentions | null): IntentionsDraft {
  const saved = loaded ?? emptyRosaryIntentions();
  return { saved, values: mapGroups((group) => [...saved[group]]) };
}

export function editIntention(draft: IntentionsDraft, group: RosaryMysteryKey, index: number, text: string): IntentionsDraft {
  const value = text.slice(0, ROSARY_INTENTION_LIMIT);
  return {
    ...draft,
    values: { ...draft.values, [group]: draft.values[group].map((old, position) => position === index ? value : old) },
  };
}

/** Somente os grupos alterados, cada um com as cinco intenções. Espaços nas pontas não contam como alteração. */
export function draftChanges({ saved, values }: IntentionsDraft): RosaryIntentionChanges {
  const changed = groups.filter((group) => values[group].some((text, index) => clean(text) !== clean(saved[group][index])));
  return Object.fromEntries(changed.map((group) => [group, values[group].map(clean)]));
}

export function hasChanges(draft: IntentionsDraft): boolean {
  return Object.keys(draftChanges(draft)).length > 0;
}

/** Depois de gravar. O que foi digitado durante a gravação continua pendente. */
export function markSaved(draft: IntentionsDraft, changes: RosaryIntentionChanges): IntentionsDraft {
  return { ...draft, saved: { ...draft.saved, ...changes } };
}

/** Nova leitura do armazenamento. Os campos com texto ainda não salvo ficam como estão. */
export function reloadDraft(draft: IntentionsDraft, loaded: RosaryIntentions | null): IntentionsDraft {
  const saved = loaded ?? emptyRosaryIntentions();
  return {
    saved,
    values: mapGroups((group) => draft.values[group].map((text, index) =>
      clean(text) !== clean(draft.saved[group][index]) ? text : saved[group][index])),
  };
}
