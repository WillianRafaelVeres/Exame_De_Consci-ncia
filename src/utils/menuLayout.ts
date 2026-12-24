/** Medidas dos menus que preenchem a tela (funções puras, testadas em tools/layout). */

export const MENU_MAX_WIDTH = 650;
export const MENU_PADDING = 16;
export const MENU_GAP = 10;

/**
 * Duas colunas quando a palavra mais larga do cartão cabe em cada uma; senão, uma coluna.
 * `cell` é a largura mínima do cartão já com margens internas e bordas, na escala de texto em uso.
 */
export function menuColumns(screenWidth: number, cell: number): 1 | 2 {
  const content = Math.min(screenWidth, MENU_MAX_WIDTH) - 2 * MENU_PADDING;
  return content >= 2 * cell + MENU_GAP ? 2 : 1;
}

/**
 * Ampliação do texto do menu pela preferência do app. A fonte do sistema já é aplicada pelo Android;
 * a soma das duas para em 1,6 para que nenhuma palavra passe da largura da tela.
 */
export function menuTextScale(preference: number, systemScale: number): number {
  return Math.max(1, Math.min(preference, 1.6 / systemScale));
}
