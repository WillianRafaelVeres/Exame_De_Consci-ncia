import { SinSourceType } from '../types';

/** Ordem em que os tipos aparecem nas listas (pecados, confissão). */
export const SIN_SOURCE_ORDER: SinSourceType[] = [
  'commandment',
  'church_precept',
  'omission',
  'capital_sin',
  'confession',
  'state_of_life',
  'manual',
];

/** Rótulo de um item ("Mandamento"). */
export const SIN_SOURCE_LABEL: Record<SinSourceType, string> = {
  commandment: 'Mandamento',
  church_precept: 'Preceito da Igreja',
  omission: 'Omissão',
  capital_sin: 'Pecado capital',
  confession: 'Última confissão',
  state_of_life: 'Estado de vida',
  manual: 'Manual',
};

/** Rótulo de um grupo ("Mandamentos"). */
export const SIN_SOURCE_GROUP_LABEL: Record<SinSourceType, string> = {
  commandment: 'Mandamentos',
  church_precept: 'Preceitos da Igreja',
  omission: 'Omissões',
  capital_sin: 'Pecados Capitais',
  confession: 'Última confissão',
  state_of_life: 'Estado de Vida',
  manual: 'Outras anotações',
};

export function isSinSourceType(value: unknown): value is SinSourceType {
  return SIN_SOURCE_ORDER.includes(value as SinSourceType);
}
