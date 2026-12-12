import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { rosaryMysteries } from '../../src/content/rosary';
import { typography } from '../../src/constants/typography';
import { availableMysteryGroups, mysteryForDay, mysteryLabels } from '../../src/content/rosarySchedule';
import { useBrisaColors, useBrisaPreferences } from '../../src/services/brisaPreferences';

export default function RosaryGroupsScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  const { preferences: { rosaryGroups } } = useBrisaPreferences();
  const [date, setDate] = useState(() => new Date());
  useFocusEffect(useCallback(() => { setDate(new Date()); }, []));
  const today = mysteryForDay(date, rosaryGroups);
  const groups = availableMysteryGroups(rosaryGroups);
  const decades = groups.reduce((total, group) => total + rosaryMysteries[group].decades.length, 0);

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Escolher mistérios</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push({ pathname: '/(tabs)/rosary', params: { mode: 'intentions' } })}
          style={styles.intentions}
        >
          <Text style={[styles.sub, { color: colors.accent }]}>Intenções</Text>
        </Pressable>
      </View>
      {groups.map((group) => (
        <Pressable
          key={group}
          accessibilityRole="button"
          style={[styles.row, { backgroundColor: group === today ? colors.cardSoft : colors.card, borderColor: group === today ? colors.accent : colors.cardBorder }]}
          onPress={() => router.push({ pathname: '/(tabs)/rosary', params: { group } })}
        >
          <MaterialCommunityIcons name="circle-multiple-outline" size={25} color={colors.accent} />
          <View style={styles.label}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{mysteryLabels[group]}</Text>
            {group === today && <Text style={[styles.sub, { color: colors.textSecondary }]}>Mistérios do dia</Text>}
          </View>
          <Feather name="chevron-right" size={19} color={colors.accent} />
        </Pressable>
      ))}
      <Pressable
        accessibilityRole="button"
        style={[styles.row, styles.complete, { backgroundColor: colors.cardSoft, borderColor: colors.purpleSoft }]}
        onPress={() => router.push({ pathname: '/(tabs)/rosary', params: { mode: 'complete' } })}
      >
        <View style={styles.label}>
          <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Rezar o Rosário</Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>Todos os mistérios · {decades} dezenas</Text>
        </View>
        <Feather name="arrow-right" size={22} color={colors.accent} />
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 650, alignSelf: 'center', padding: 16, gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: typography.bold, fontSize: 24 },
  intentions: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  complete: { marginTop: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, minHeight: 60, borderRadius: 16, borderWidth: 1 },
  label: { flex: 1, gap: 4 },
  rowTitle: { fontFamily: typography.semibold, fontSize: 17 },
  sub: { fontFamily: typography.interface, fontSize: 13 },
});
