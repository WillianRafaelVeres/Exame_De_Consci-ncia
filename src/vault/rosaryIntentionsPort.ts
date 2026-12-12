import { useMemo } from 'react';
import { useVault } from '../context/VaultAuthContext';
import type { RosaryIntentionsStore } from './rosaryIntentions';

export type { RosaryIntentions, RosaryIntentionsStore } from './rosaryIntentions';

export function useRosaryIntentionsStore(focused: boolean): RosaryIntentionsStore | null {
  const { vault, generation } = useVault();
  return useMemo(() => focused && generation ? vault.openRosaryIntentions(generation) : null, [focused, generation, vault]);
}
