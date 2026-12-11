import { rosaryMysteryByDay, type RosaryMysteryKey } from './rosary';

const traditionalDays: readonly RosaryMysteryKey[] = [
  'glorious', 'joyful', 'sorrowful', 'glorious', 'joyful', 'sorrowful', 'glorious',
];

export const mysteryLabels: Record<RosaryMysteryKey, string> = {
  joyful: 'Mistérios Gozosos',
  luminous: 'Mistérios Luminosos',
  sorrowful: 'Mistérios Dolorosos',
  glorious: 'Mistérios Gloriosos',
};

export function availableMysteryGroups(groups: 3 | 4): RosaryMysteryKey[] {
  return groups === 3 ? ['joyful', 'sorrowful', 'glorious'] : ['joyful', 'luminous', 'sorrowful', 'glorious'];
}

export function mysteryForDay(date: Date, groups: 3 | 4): RosaryMysteryKey {
  return groups === 3 ? traditionalDays[date.getDay()] : rosaryMysteryByDay[date.getDay()];
}
