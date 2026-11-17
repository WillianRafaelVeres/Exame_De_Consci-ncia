/** Breviário — cores do texto litúrgico sobre o tema escuro do app. */
import { theme } from '../../constants/theme';

export const breviarioColors = {
  /** rubricas, ℣/℟, Ant., capitulares (o "vermelho" dos livros litúrgicos) */
  rubric: '#D9776B',
  text: theme.colors.textPrimary,
  /** coluna latina no modo bilíngue */
  latin: '#B9A88F',
  muted: theme.colors.textMuted,
  /** marca lateral das linhas que são rascunho de tradução por IA */
  draftMark: 'rgba(201,146,76,0.55)',
  draftBg: 'rgba(201,146,76,0.07)',
};
