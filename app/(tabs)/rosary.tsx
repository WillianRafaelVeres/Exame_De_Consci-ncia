import { useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Button } from '../../src/components/Button';
import { useVault } from '../../src/context/VaultAuthContext';
import { StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { typography } from '../../src/constants/typography';
import { RosaryIntentionsForm } from '../../src/components/RosaryIntentionsForm';
import { RosarySession } from '../../src/components/RosarySession';
import type { RosaryMysteryKey } from '../../src/content/rosary';
import { availableMysteryGroups, mysteryForDay } from '../../src/content/rosarySchedule';
import { useBrisaColors, useBrisaPreferences } from '../../src/services/brisaPreferences';
import { VAULT_UNAVAILABLE_MESSAGE } from '../../src/vault/availability';
import { useRosaryIntentionsStore } from '../../src/vault/rosaryIntentionsPort';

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
  const colors = useBrisaColors();
  const focused = useIsFocused();
  const { vault, generation, status } = useVault();
  const [error, setError] = useState(false);
  const store = useRosaryIntentionsStore(focused);
  const canUnlock = vault.available && focused && (status === 'locked' || status === 'error');
  const unlock = async () => {
    setError(false);
    try { setError(!await vault.unlock()); } catch { setError(true); }
  };
  if (store) {
    return (
      <>
        <Stack.Screen options={{ title: 'Intenções' }} />
        <RosaryIntentionsForm key={generation} store={store} groups={groups} initialGroup={initialGroup} />
      </>
    );
  }
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: 'Intenções' }} />
      <View style={[styles.notice, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Intenções pessoais</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>
          {vault.available ? (error ? 'Não foi possível abrir o Cofre.' : 'Abra o Cofre para consultar ou editar suas intenções.') : VAULT_UNAVAILABLE_MESSAGE}
        </Text>
        {canUnlock && <Button title="Desbloquear Cofre" onPress={() => void unlock()} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 16 },
  notice: { width: '100%', maxWidth: 600, alignSelf: 'center', borderWidth: 1, borderRadius: 16, padding: 16, gap: 6 },
  title: { fontSize: 20, fontFamily: typography.bold },
  message: { fontSize: 14, fontFamily: typography.interface },
});
