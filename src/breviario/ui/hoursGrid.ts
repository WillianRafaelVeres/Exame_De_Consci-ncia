/** Breviário: medidas da grade das Horas. Sem dependências de React. */

export const HOURS_GRID = {
  /** margem lateral da tela, vão entre cartões, respiro interno e borda do cartão */
  gutter: 12,
  gap: 8,
  padding: 10,
  border: 1,
  maxWidth: 680,
  nameSize: 17,
  subSize: 13,
  /** usados só no cartão de uma coluna, em que ícone, texto e seta ficam lado a lado */
  iconSize: 40,
  chevronSize: 20,
  inlineGap: 12,
} as const;

/** Larguras medidas nas fontes do app, em múltiplos do tamanho da letra. */
const NAME_EM = 5.38; // "Completas" em Plus Jakarta Sans Bold
const SUB_EM = 8.39; // "Antes do repouso" em Plus Jakarta Sans
/** Folga para diferenças de arredondamento entre aparelhos. */
const SAFETY = 1.05;

export interface HoursGrid {
  columns: 1 | 2;
  /** largura livre para o texto dentro de um cartão */
  textWidth: number;
  /** falso só quando nem numa coluna o nome cabe ao lado do ícone */
  showIcon: boolean;
}

/**
 * Duas colunas quando o nome e a legenda mais longos cabem inteiros numa linha; senão, uma.
 * `textScale` é o tamanho de texto do app multiplicado pelo do sistema.
 */
export function hoursGrid(width: number, textScale: number): HoursGrid {
  const g = HOURS_GRID;
  const available = Math.min(width, g.maxWidth) - 2 * g.gutter;
  const inset = 2 * (g.padding + g.border);
  const nameWidth = NAME_EM * g.nameSize * textScale * SAFETY;
  const subWidth = SUB_EM * g.subSize * textScale * SAFETY;

  const half = (available - g.gap) / 2 - inset;
  if (half >= Math.max(nameWidth, subWidth)) return { columns: 2, textWidth: half, showIcon: true };

  const bare = available - inset - g.chevronSize - g.inlineGap;
  const withIcon = bare - g.iconSize - g.inlineGap;
  const showIcon = withIcon >= nameWidth;
  return { columns: 1, textWidth: showIcon ? withIcon : bare, showIcon };
}
