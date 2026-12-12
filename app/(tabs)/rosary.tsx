import { StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { typography } from '../../src/constants/typography';
import { RosarySession } from '../../src/components/RosarySession';
import { availableMysteryGroups, mysteryForDay } from '../../src/content/rosarySchedule';
import { useBrisaColors, useBrisaPreferences } from '../../src/services/brisaPreferences';
import { VAULT_UNAVAILABLE_MESSAGE } from '../../src/vault/availability';

export default function RosaryScreen() {
  const { group, mode } = useLocalSearchParams<{ group?: string; mode?: string }>();
  const { preferences: { rosaryGroups } } = useBrisaPreferences();
  if (mode === 'intentions') return <IntentionsPreview />;

  const available = availableMysteryGroups(rosaryGroups);
  const selected = available.find((entry) => entry === group) ?? mysteryForDay(new Date(), rosaryGroups);
  const completeRosary = mode === 'complete';
  const groups = completeRosary ? available : [selected];

  return <RosarySession key={groups.join(',')} groups={groups} completeRosary={completeRosary} />;
}

function IntentionsPreview() {
  const colors = useBrisaColors();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: 'Intenções' }} />
      <View style={[styles.notice, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Intenções pessoais</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>{VAULT_UNAVAILABLE_MESSAGE}</Text>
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
