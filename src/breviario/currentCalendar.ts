export const currentRanks = ['solenidade', 'festa', 'memoria', 'memoria_facultativa', 'domingo', 'feria'] as const;
export const currentColors = ['branco', 'vermelho', 'verde', 'roxo', 'rosa', 'preto', 'dourado'] as const;
export const currentSeasons = ['advento', 'natal', 'quaresma', 'triduo', 'pascoa', 'tempo_comum'] as const;
const sourceKinds = ['diretorio', 'app-oficial', 'cnbb-artigo', 'decreto', 'secundaria', 'ficticia'] as const;

export type CurrentRank = typeof currentRanks[number];
export type CurrentColor = typeof currentColors[number];
export type CurrentSeason = typeof currentSeasons[number];
type SourceKind = typeof sourceKinds[number];
type CalendarSource = {
  id: string;
  kind: SourceKind;
  title: string;
  edition: string;
  reference: string;
  accessedOn: string;
};

export type CalendarField<T> =
  | { value: T; status: 'conferido' | 'secundario'; sourceId: string }
  | { value: T; status: 'derivado'; sourceId: string; note: string }
  | { value: null; status: 'nao_confirmado' | 'nao_se_aplica'; sourceId?: string; note?: string };

export type CurrentCelebration = {
  id: string;
  title: CalendarField<string>;
  rank: CalendarField<CurrentRank>;
  colors: CalendarField<readonly CurrentColor[]>;
};

export type CurrentCalendarDay = {
  principal: CurrentCelebration;
  optional: readonly CurrentCelebration[] | null;
  season: CalendarField<CurrentSeason>;
  seasonWeek: CalendarField<number>;
};

export type CalendarInterval = { from: string; to: string };
export type CurrentCalendarPackage = {
  schemaVersion: 1;
  calendarId: 'roman-current-br';
  packageVersion: string;
  synthetic: boolean;
  usageClearance: { status: 'pendente' | 'autorizado'; note: string };
  sources: readonly CalendarSource[];
  coverage: readonly CalendarInterval[];
  days: Readonly<Record<string, CurrentCalendarDay>>;
};

type NoSourceReason = 'ausente' | 'invalido' | 'nao_autorizado';
export type CurrentCalendarResult =
  | { kind: 'ok'; date: string; day: CurrentCalendarDay }
  | { kind: 'fora_da_cobertura'; date: string; coverage: readonly CalendarInterval[] }
  | { kind: 'sem_fonte'; date: string; reason: NoSourceReason }
  | { kind: 'data_invalida' };

type PackageValidation = { ok: true; catalog: CurrentCalendarPackage } | { ok: false; reason: NoSourceReason };

const isObject = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const hasText = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0;
const includes = (list: readonly string[], value: unknown) => typeof value === 'string' && list.includes(value);
const millisPerDay = 86_400_000;

function dayNumber(value: unknown): number {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return NaN;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return NaN;
  return date.getTime() / millisPerDay;
}

function hasValidCoverage(coverage: unknown, days: Record<string, unknown>): boolean {
  if (!Array.isArray(coverage) || !coverage.length) return false;
  let previousEnd = -Infinity;
  let expectedDays = 0;
  for (const range of coverage) {
    if (!isObject(range)) return false;
    const from = dayNumber(range.from);
    const to = dayNumber(range.to);
    if (!Number.isFinite(from) || !Number.isFinite(to) || from > to || from <= previousEnd) return false;
    previousEnd = to;
    expectedDays += to - from + 1;
  }

  const dates = Object.keys(days);
  return dates.length === expectedDays && dates.every((date) => Number.isFinite(dayNumber(date)) &&
    coverage.some(({ from, to }) => date >= from && date <= to));
}

function hasValidColors(value: unknown): boolean {
  return Array.isArray(value) && value.length > 0 && new Set(value).size === value.length &&
    value.every((color) => includes(currentColors, color));
}

export function validateCurrentCalendarPackage(
  value: unknown,
  { allowSynthetic = false } = {},
): PackageValidation {
  if (value === null || value === undefined) return { ok: false, reason: 'ausente' };
  const invalid = { ok: false, reason: 'invalido' } as const;
  const unauthorized = { ok: false, reason: 'nao_autorizado' } as const;
  if (!isObject(value) || value.schemaVersion !== 1 || value.calendarId !== 'roman-current-br' ||
      !hasText(value.packageVersion) || typeof value.synthetic !== 'boolean' ||
      !isObject(value.usageClearance) || !includes(['pendente', 'autorizado'], value.usageClearance.status) ||
      !hasText(value.usageClearance.note) || !Array.isArray(value.sources) || !value.sources.length ||
      !isObject(value.days) || !hasValidCoverage(value.coverage, value.days)) return invalid;

  const syntheticTest = value.synthetic && allowSynthetic;
  if (!syntheticTest && (value.synthetic || value.usageClearance.status !== 'autorizado')) return unauthorized;

  const sources = new Map<string, SourceKind>();
  for (const source of value.sources) {
    if (!isObject(source) || !hasText(source.id) || sources.has(source.id) ||
        !includes(sourceKinds, source.kind) || !hasText(source.title) || !hasText(source.edition) ||
        !hasText(source.reference) || !Number.isFinite(dayNumber(source.accessedOn))) return invalid;
    if (!syntheticTest && source.kind === 'ficticia') return unauthorized;
    sources.set(source.id, source.kind as SourceKind);
  }

  let containsSecondaryField = false;
  function hasValidField(field: unknown, accepts: (input: unknown) => boolean): boolean {
    if (!isObject(field)) return false;
    const source = typeof field.sourceId === 'string' ? sources.get(field.sourceId) : undefined;
    if (field.sourceId !== undefined && !source) return false;
    if (field.status === 'nao_confirmado' || field.status === 'nao_se_aplica') {
      return field.value === null;
    }
    if (!source || !accepts(field.value)) return false;
    if (field.status === 'secundario') {
      containsSecondaryField = true;
      return source === 'secundaria' || syntheticTest;
    }
    if (source === 'secundaria') return false;
    return field.status === 'conferido' || (field.status === 'derivado' && hasText(field.note));
  }

  function hasValidCelebration(value: unknown): value is CurrentCelebration {
    return isObject(value) && hasText(value.id) &&
      hasValidField(value.title, hasText) &&
      hasValidField(value.rank, (rank) => includes(currentRanks, rank)) &&
      hasValidField(value.colors, hasValidColors);
  }

  for (const day of Object.values(value.days)) {
    if (!isObject(day) || !hasValidCelebration(day.principal) ||
        !hasValidField(day.season, (season) => includes(currentSeasons, season)) ||
        !hasValidField(day.seasonWeek, (week) => typeof week === 'number' && Number.isInteger(week) && week > 0)) return invalid;
    if (day.optional !== null) {
      if (!Array.isArray(day.optional)) return invalid;
      const ids = new Set([day.principal.id]);
      for (const option of day.optional) {
        if (!hasValidCelebration(option) || ids.has(option.id)) return invalid;
        ids.add(option.id);
      }
    }
  }

  if (containsSecondaryField && !syntheticTest) return unauthorized;
  return { ok: true, catalog: value as CurrentCalendarPackage };
}

// Valida uma vez. O resultado depende só do pacote selecionado e da data civil inteira.
export function createCurrentCalendar(value: unknown, options?: { allowSynthetic?: boolean }) {
  const validation = validateCurrentCalendarPackage(value, options);
  return (date: string): CurrentCalendarResult => {
    if (!Number.isFinite(dayNumber(date))) return { kind: 'data_invalida' };
    if (!validation.ok) return { kind: 'sem_fonte', date, reason: validation.reason };
    const { days, coverage } = validation.catalog;
    const day = days[date];
    return day ? { kind: 'ok', date, day } : { kind: 'fora_da_cobertura', date, coverage };
  };
}
