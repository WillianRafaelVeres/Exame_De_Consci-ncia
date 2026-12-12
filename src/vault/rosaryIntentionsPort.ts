import type { RosaryMysteryKey } from '../content/rosary';

/** Cinco intenções por grupo, uma por dezena. Texto pessoal: só pode ser gravado cifrado. */
export type RosaryIntentions = Record<RosaryMysteryKey, string[]>;

export interface RosaryIntentionsStore {
  /** null quando nada foi salvo. Rejeita se o Cofre não puder ser lido. */
  load(): Promise<RosaryIntentions | null>;
  save(intentions: RosaryIntentions): Promise<void>;
}

/**
 * Ponto de ligação com o Cofre. Devolva o armazenamento apenas com a sessão desbloqueada:
 * com null o formulário sai da tela, e o rascunho em memória vai junto.
 * As intenções antigas ('custodia:rosary_intentions:v1') são por dia da semana, não por grupo.
 */
export function useRosaryIntentionsStore(): RosaryIntentionsStore | null {
  return null;
}
