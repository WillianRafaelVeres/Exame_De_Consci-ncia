/**
 * Tempos litúrgicos do calendário de 1962 (Rubricae Generales de 1960, n. 71–76).
 *
 * Módulo leve, sem dependências: o banco do Breviário já traz a festa de cada dia; este
 * módulo serve para saber o tempo litúrgico e a data da Páscoa sem consultar o banco
 * (por exemplo, para o tema da tela ou para datas fora do período do banco).
 *
 * Datas são strings ISO `AAAA-MM-DD` (data civil, sem fuso horário).
 * Implementação de referência: tools/breviario/pipeline/seasons.py (as duas são conferidas
 * dia a dia por tools/breviario/pipeline/check_calendar.py).
 */

export type LiturgicalSeason =
  | 'adventus'
  | 'nativitatis'
  | 'epiphaniae'
  | 'post_epiphaniam'
  | 'septuagesimae'
  | 'quadragesimae'
  | 'passionis'
  | 'paschale'
  | 'post_pentecosten';

export const SEASON_NAMES: Record<LiturgicalSeason, { la: string; pt: string }> = {
  adventus: { la: 'Tempus Adventus', pt: 'Tempo do Advento' },
  nativitatis: { la: 'Tempus Nativitatis', pt: 'Tempo do Natal' },
  epiphaniae: { la: 'Tempus Epiphaniæ', pt: 'Tempo da Epifania' },
  post_epiphaniam: { la: 'Tempus per annum post Epiphaniam', pt: 'Tempo depois da Epifania' },
  septuagesimae: { la: 'Tempus Septuagesimæ', pt: 'Tempo da Septuagésima' },
  quadragesimae: { la: 'Tempus Quadragesimæ', pt: 'Tempo da Quaresma' },
  passionis: { la: 'Tempus Passionis', pt: 'Tempo da Paixão' },
  paschale: { la: 'Tempus Paschale', pt: 'Tempo Pascal' },
  post_pentecosten: { la: 'Tempus per annum post Pentecosten', pt: 'Tempo depois de Pentecostes' },
};

const DAY_MS = 86_400_000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function toDays(iso: string): number {
  const m = ISO_DATE.exec(iso);
  if (!m) throw new Error(`Data inválida: ${iso}`);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = Date.UTC(y, mo - 1, d);
  const check = new Date(t);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() !== mo - 1 || check.getUTCDate() !== d) {
    throw new Error(`Data inválida: ${iso}`);
  }
  return t / DAY_MS;
}

function fromDays(days: number): string {
  return new Date(days * DAY_MS).toISOString().slice(0, 10);
}

function ymd(y: number, m: number, d: number): number {
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

/** Domingo de Páscoa (calendário gregoriano; algoritmo de Meeus/Jones/Butcher). */
export function easterSunday(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return fromDays(ymd(year, month, day));
}

/** 1º domingo do Advento (o 4º domingo antes do Natal). */
export function firstAdventSunday(year: number): string {
  const christmas = ymd(year, 12, 25);
  const weekday = new Date(christmas * DAY_MS).getUTCDay(); // 0 = domingo
  const back = weekday === 0 ? 7 : weekday;
  return fromDays(christmas - back - 21);
}

/** Tempo litúrgico de uma data civil. */
export function liturgicalSeason(iso: string): LiturgicalSeason {
  const t = toDays(iso);
  const y = Number(iso.slice(0, 4));
  const easter = toDays(easterSunday(y));
  if (t >= toDays(firstAdventSunday(y))) {
    return t < ymd(y, 12, 25) ? 'adventus' : 'nativitatis';
  }
  if (t <= ymd(y, 1, 5)) return 'nativitatis';
  if (t <= ymd(y, 1, 13)) return 'epiphaniae';
  if (t < easter - 63) return 'post_epiphaniam';
  if (t < easter - 46) return 'septuagesimae';
  if (t < easter - 14) return 'quadragesimae';
  if (t < easter) return 'passionis';
  if (t < easter + 56) return 'paschale';
  return 'post_pentecosten';
}

/** Soma dias a uma data ISO (útil para navegar no calendário). */
export function addDays(iso: string, days: number): string {
  return fromDays(toDays(iso) + days);
}
