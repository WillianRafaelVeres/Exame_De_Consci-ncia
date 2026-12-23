import { useCallback, useSyncExternalStore } from 'react';
import { useVault } from '../context/VaultAuthContext';
import type { RosaryIntentionsStore } from './rosaryIntentions';

export type { RosaryIntentions, RosaryIntentionsStore } from './rosaryIntentions';

/** As intenções não pedem desbloqueio. O retorno é nulo só quando o aparelho não consegue guardá-las. */
export function useRosaryIntentionsStore(focused: boolean): RosaryIntentionsStore | null {
  const { vault } = useVault();
  return focused ? vault.openRosaryIntentions() : null;
}

/** Intenções escritas na versão 2.0.2, que só podem ser lidas com o Cofre aberto uma vez. */
export function useLegacyRosaryIntentions(): { pending: boolean; bring(): Promise<boolean> } {
  const { vault } = useVault();
  const pending = useSyncExternalStore(vault.subscribe, vault.hasLegacyIntentions, () => false);
  const bring = useCallback(async () => {
    if (!vault.hasLegacyIntentions()) return true;
    try {
      // Abrir o Cofre já traz as intenções antigas.
      await vault.unlock();
    } catch {
      return false;
    }
    return !vault.hasLegacyIntentions();
  }, [vault]);
  return { pending, bring };
}
