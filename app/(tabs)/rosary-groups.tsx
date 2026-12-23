import { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { rosaryMysteries } from '../../src/content/rosary';
import { Header } from '../../src/components/Header';
import { typography } from '../../src/constants/typography';
import { availableMysteryGroups, mysteryDays, mysteryForDay, mysteryLabels } from '../../src/content/rosarySchedule';
import { useBrisaColors, useBrisaPreferences } from '../../src/services/brisaPreferences';

export default function RosaryGroupsScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  const { preferences: { rosaryGroups } } = useBrisaPreferences();
  const [date, setDate] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    const refresh = () => setDate(new Date());
    refresh();
    const timer = setInterval(refresh, 15_000);
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') refresh(); });
    return () => { clearInterval(timer); appState.remove(); };
  }, []));
  const today = mysteryForDay(date, rosaryGroups);
  const groups = availableMysteryGroups(rosaryGroups);
  const decades = groups.reduce((total, group) => total + rosaryMysteries[group].decades.length, 0);

  const dateLine = date.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Header
        title="Terço"
        rightText="Intenções"
        onRightPress={() => router.push({ pathname: '/(tabs)/rosary', params: { mode: 'intentions' } })}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
      />
      <ScrollView style={styles.body} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Text style={[styles.date, { color: colors.textSecondary }]}>{dateLine.charAt(0).toUpperCase() + dateLine.slice(1)}</Text>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Mistérios</Text>
        </View>
        {groups.map((group) => (
          <Pressable
            key={group}
            accessibilityRole="button"
            accessibilityLabel={mysteryLabels[group] + ' · ' + mysteryDays(group, rosaryGroups) + (group === today ? ' · Hoje' : '')}
            style={[styles.row, { backgroundColor: group === today ? colors.cardSoft : colors.card, borderColor: group === today ? colors.accent : colors.cardBorder }]}
            onPress={() => router.push({ pathname: '/(tabs)/rosary', params: { group } })}
          >
            <MaterialCommunityIcons name="circle-multiple-outline" size={28} color={colors.accent} />
            <View style={styles.label}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{mysteryLabels[group]}</Text>
              <Text style={[styles.sub, { color: colors.textSecondary }]}>{mysteryDays(group, rosaryGroups)}</Text>
            </View>
            {group === today && <Text style={[styles.today, { color: colors.accent }]}>Hoje</Text>}
            <Feather name="chevron-right" size={19} color={colors.accent} />
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          style={[styles.row, { backgroundColor: colors.cardSoft, borderColor: colors.purpleSoft }]}
          onPress={() => router.push({ pathname: '/(tabs)/rosary', params: { mode: 'complete' } })}
        >
          <View style={styles.label}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Rezar o Rosário</Text>
            <Text style={[styles.sub, { color: colors.textSecondary }]}>Todos os mistérios · {decades} dezenas</Text>
          </View>
          <Feather name="arrow-right" size={22} color={colors.accent} />
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  content: { width: '100%', maxWidth: 650, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 10, flexGrow: 1 },
  screen: { flex: 1 },
  top: { alignItems: 'center', gap: 2, marginBottom: 2 },
  date: { fontFamily: typography.interface, fontSize: 15 },
  title: { fontFamily: typography.bold, fontSize: 23 },
  today: { fontFamily: typography.semibold, fontSize: 14 },
  // Os cartões dividem entre si a altura livre da tela.
  row: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10, minHeight: 64, borderRadius: 16, borderWidth: 1 },
  label: { flex: 1, gap: 4 },
  rowTitle: { fontFamily: typography.semibold, fontSize: 18 },
  sub: { fontFamily: typography.interface, fontSize: 14 },
});
