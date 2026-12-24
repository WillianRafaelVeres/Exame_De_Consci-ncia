/** "2026-12-17" é um dia do calendário local; `new Date` leria como UTC e recuaria um dia no Brasil. */
function parseLocal(dateStr: string): Date {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(dateStr);
}

export function formatDate(dateStr: string): string {
  const date = parseLocal(dateStr);
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatRelative(dateStr: string): string {
  const date = parseLocal(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return 'hoje';
  if (diffDays === 1) return 'ontem';
  if (diffDays < 7) return `há ${diffDays} dias`;
  if (diffDays < 30) return `há ${Math.floor(diffDays / 7)} semana(s)`;
  if (diffDays < 365) return `há ${Math.floor(diffDays / 30)} mês(es)`;
  return `há ${Math.floor(diffDays / 365)} ano(s)`;
}

/** Dia de hoje no fuso do aparelho (em UTC, depois das 21h no Brasil já seria amanhã). */
export function todayISO(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function daysBetween(a: string, b: string): number {
  const da = new Date(a);
  const db = new Date(b);
  return Math.abs(Math.floor((db.getTime() - da.getTime()) / (1000 * 60 * 60 * 24)));
}
