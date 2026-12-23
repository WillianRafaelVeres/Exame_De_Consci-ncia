import type { RosaryMysteryKey } from '../content/rosary';

export const ROSARY_INTENTION_LIMIT = 280;
const groups = ['joyful', 'luminous', 'sorrowful', 'glorious'] as const satisfies readonly RosaryMysteryKey[];

export type RosaryIntentions = Record<RosaryMysteryKey, string[]>;
export type RosaryIntentionChanges = Partial<RosaryIntentions>;

function isGroup(value: unknown): value is string[] {
  return Array.isArray(value) && value.length === 5 &&
    Array.from(value).every((item) => typeof item === 'string' && item.length <= ROSARY_INTENTION_LIMIT);
}

export function isRosaryIntentionChanges(value: unknown): value is RosaryIntentionChanges {
  return !!value && typeof value === 'object' && !Array.isArray(value) &&
    Object.entries(value).every(([name, items]) =>
      groups.some((group) => group === name) && isGroup(items));
}

export function emptyRosaryIntentions(): RosaryIntentions {
  return { joyful: ['', '', '', '', ''], luminous: ['', '', '', '', ''], sorrowful: ['', '', '', '', ''], glorious: ['', '', '', '', ''] };
}

/** O que já foi escrito prevalece. Só os campos em branco recebem o texto antigo. */
export function mergeRosaryIntentions(current: RosaryIntentions, old: RosaryIntentions): RosaryIntentions {
  const merged = emptyRosaryIntentions();
  for (const group of groups) {
    merged[group] = current[group].map((text, index) => text.trim() ? text : old[group][index]);
  }
  return merged;
}

export function readRosaryIntentions(payload: string | null): RosaryIntentions | null {
  if (payload === null) return null;
  const value: unknown = JSON.parse(payload);
  if (!isRosaryIntentionChanges(value) || !groups.every((group) => Object.hasOwn(value, group))) {
    throw new Error('invalid-rosary-intentions');
  }
  return value as RosaryIntentions;
}

export interface RosaryIntentionsStore {
  load(): Promise<RosaryIntentions | null>;
  save(changes: RosaryIntentionChanges): Promise<void>;
}
