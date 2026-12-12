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

const daysWithFourGroups: Record<RosaryMysteryKey, string> = {
  joyful: 'Segunda e sábado', luminous: 'Quinta-feira', sorrowful: 'Terça e sexta', glorious: 'Quarta e domingo',
};

// Na divisão tradicional os luminosos não entram: a quinta passa aos gozosos e o sábado aos gloriosos.
const daysWithThreeGroups: Record<RosaryMysteryKey, string> = {
  joyful: 'Segunda e quinta', luminous: '', sorrowful: 'Terça e sexta', glorious: 'Quarta, sábado e domingo',
};

export function mysteryDays(group: RosaryMysteryKey, groups: 3 | 4): string {
  return (groups === 3 ? daysWithThreeGroups : daysWithFourGroups)[group];
}

export function availableMysteryGroups(groups: 3 | 4): RosaryMysteryKey[] {
  return groups === 3 ? ['joyful', 'sorrowful', 'glorious'] : ['joyful', 'luminous', 'sorrowful', 'glorious'];
}

export function mysteryForDay(date: Date, groups: 3 | 4): RosaryMysteryKey {
  return groups === 3 ? traditionalDays[date.getDay()] : rosaryMysteryByDay[date.getDay()];
}
