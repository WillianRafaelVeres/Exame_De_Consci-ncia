/** Breviário — formatação em português (datas, classes, cores). Sem dependências de React. */
import { addDays } from '../liturgicalCalendar';
import type { Day, LiturgicalColor, Season } from '../repository';

export { addDays };

export function parseOfficeDate(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    return addDays(value, 0) === value ? value : null;
  } catch {
    return null;
  }
}

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro',
  'outubro', 'novembro', 'dezembro'];

/** Data civil de hoje no fuso do aparelho (AAAA-MM-DD). */
export function localTodayISO(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parts(iso: string): { y: number; m: number; d: number; weekday: number } {
  const [y, m, d] = iso.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, weekday };
}

/** "terça-feira, 17 de novembro de 2026" */
export function formatLongDate(iso: string): string {
  const { y, m, d, weekday } = parts(iso);
  return `${WEEKDAYS[weekday]}, ${d} de ${MONTHS[m - 1]} de ${y}`;
}

/** "17 de novembro" */
export function formatShortDate(iso: string): string {
  const { m, d } = parts(iso);
  return `${d} de ${MONTHS[m - 1]}`;
}

/** "17/11/2026" */
export function formatNumericDate(iso: string): string {
  const { y, m, d } = parts(iso);
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

const ROMAN: Record<string, string> = { I: '1ª', II: '2ª', III: '3ª', IV: '4ª' };

/** "III. classis" -> "3ª classe"; "Dies Octavæ I. classis" -> "Oitava · 1ª classe". */
export function formatRank(rankLa: string): string {
  const m = /^(Dies Octavæ )?(I|II|III|IV)\. classis$/.exec(rankLa.trim());
  if (!m) return rankLa;
  const cls = `${ROMAN[m[2]]} classe`;
  return m[1] ? `Oitava · ${cls}` : cls;
}

export const COLOR_NAMES: Record<LiturgicalColor, string> = {
  white: 'Branco',
  red: 'Vermelho',
  green: 'Verde',
  violet: 'Roxo',
  rose: 'Rosa',
  black: 'Preto',
};

/** Cores para o ponto de cor litúrgica (legíveis sobre o fundo escuro do app). */
export const COLOR_SWATCH: Record<LiturgicalColor, string> = {
  white: '#F3EEE3',
  red: '#C8463D',
  green: '#4F8A57',
  violet: '#7A5AA6',
  rose: '#D98FA8',
  black: '#0B0B0C',
};

export const SEASON_SHORT: Record<Season, string> = {
  adventus: 'Advento',
  nativitatis: 'Natal',
  epiphaniae: 'Epifania',
  post_epiphaniam: 'Depois da Epifania',
  septuagesimae: 'Septuagésima',
  quadragesimae: 'Quaresma',
  passionis: 'Paixão',
  paschale: 'Tempo Pascal',
  post_pentecosten: 'Depois de Pentecostes',
};

/** Nome da celebração em português (ou o latim, se não houver). */
export function titleOf(c: { titlePt: string | null; titleLa: string }): string {
  return c.titlePt ?? c.titleLa;
}

/** Linha explicativa das Vésperas do dia ("I Vésperas de …" quando são do dia seguinte). */
export function vespersCaption(day: Day): string | null {
  if (day.vespers.kind === 'first') {
    return `I Vésperas: ${titleOf(day.vespers)}`;
  }
  return null;
}

/** Palavras com o plural certo: "1 comemoração", "2 comemorações". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
