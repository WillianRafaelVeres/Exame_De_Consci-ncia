/**
 * Breviário — regras da virada do dia. Módulo puro (sem React), testado em
 * tools/breviario/app/day-rollover.test.mjs; os hooks ficam em useToday.ts.
 *
 * Datas são strings `AAAA-MM-DD` da data civil do aparelho, comparáveis como texto.
 */

/** Data civil de hoje no fuso do aparelho (AAAA-MM-DD). */
export function localTodayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Dia escolhido na lista das Horas (null = acompanhar hoje) e o dia em que a escolha foi feita. */
export interface DaySelection {
  date: string | null;
  madeOn: string;
}

export function selectDay(date: string | null, now: Date = new Date()): DaySelection {
  return { date, madeOn: localTodayISO(now) };
}

/** A escolha vale até a virada do dia; depois a lista volta a acompanhar hoje. */
export function activeSelection(selection: DaySelection, today: string): string | null {
  return selection.madeOn >= today ? selection.date : null;
}

/** Ausência a partir da qual a volta ao app é uma nova oração, e não uma pausa na mesma. */
const NEW_VISIT_MS = 2 * 60 * 60 * 1000;

/**
 * A hora aberta na tela ficou para trás? Só quando era de hoje (ou adiantada) ao ser aberta, o dia
 * dela já passou e o app ficou muito tempo fora de uso. Completas rezadas à meia-noite continuam na
 * tela, e um dia antigo aberto de propósito também.
 */
export function isOfficeStale({ date, openedOn, leftAt, backAt }: {
  date: string;
  openedOn: string;
  leftAt: Date;
  backAt: Date;
}): boolean {
  return date >= openedOn
    && date < localTodayISO(backAt)
    && backAt.getTime() - leftAt.getTime() >= NEW_VISIT_MS;
}
