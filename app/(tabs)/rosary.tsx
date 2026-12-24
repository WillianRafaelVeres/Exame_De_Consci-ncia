import { useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { RosaryIntentionsForm } from '../../src/components/RosaryIntentionsForm';
import { RosarySession } from '../../src/components/RosarySession';
import type { RosaryMysteryKey } from '../../src/content/rosary';
import { availableMysteryGroups, mysteryForDay } from '../../src/content/rosarySchedule';
import { useBrisaPreferences } from '../../src/services/brisaPreferences';
import { useLegacyRosaryIntentions, useRosaryIntentionsStore } from '../../src/vault/rosaryIntentionsPort';

export default function RosaryScreen() {
  const { group, mode } = useLocalSearchParams<{ group?: string; mode?: string }>();
  const { preferences: { rosaryGroups } } = useBrisaPreferences();
  // O dia fica fixo enquanto a tela está aberta: virar a meia-noite não troca os mistérios no meio da reza.
  const [openedAt] = useState(() => new Date());

  const available = availableMysteryGroups(rosaryGroups);
  const selected = available.find((entry) => entry === group) ?? mysteryForDay(openedAt, rosaryGroups);
  if (mode === 'intentions') return <Intentions groups={available} initialGroup={selected} />;
  const completeRosary = mode === 'complete';
  const groups = completeRosary ? available : [selected];

  return <RosarySession key={groups.join(',')} groups={groups} completeRosary={completeRosary} />;
}

function Intentions({ groups, initialGroup }: { groups: readonly RosaryMysteryKey[]; initialGroup: RosaryMysteryKey }) {
  const focused = useIsFocused();
  const store = useRosaryIntentionsStore(focused);
  const legacy = useLegacyRosaryIntentions();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <RosaryIntentionsForm store={store} focused={focused} groups={groups} initialGroup={initialGroup} legacy={legacy} />
    </>
  );
}
