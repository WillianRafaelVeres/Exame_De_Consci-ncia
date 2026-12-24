import React, { useCallback, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Button } from '../../src/components/Button';
import { Header } from '../../src/components/Header';
import { RosaryIcon } from '../../src/components/RosaryIcon';
import { rosaryMysteries } from '../../src/content/rosary';
import { typography } from '../../src/constants/typography';
import { availableMysteryGroups, mysteryDays, mysteryForDay, mysteryLabels } from '../../src/content/rosarySchedule';
import { useBrisaColors, useBrisaPreferences, useBrisaTokens } from '../../src/services/brisaPreferences';

export default function RosaryGroupsScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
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
  const capDate = dateLine.charAt(0).toUpperCase() + dateLine.slice(1);

  return (
    <BrisaScreen>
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
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Rezar ${mysteryLabels[today]}, mistérios de hoje`}
          onPress={() => router.push({ pathname: '/(tabs)/rosary', params: { group: today } })}
          style={({ pressed }) => [styles.heroWrap, { borderColor: tokens.heroBorder }, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={[...tokens.heroGradient]}
            start={{ x: 0, y: 0.1 }}
            end={{ x: 1, y: 0.95 }}
            style={styles.hero}
          >
            <View style={[styles.pill, { backgroundColor: tokens.heroPillBg }]}>
              <Text style={[styles.pillText, { color: tokens.heroPillText }]}>{capDate}</Text>
            </View>
            <View>
              <Text accessibilityRole="header" style={[styles.heroTitle, { color: tokens.heroTitle }]}>
                {mysteryLabels[today]}
              </Text>
              <Text style={[styles.heroSub, { color: tokens.heroSub }]}>
                5 dezenas com cenas, passagens bíblicas e meditação.
              </Text>
            </View>
            <View style={styles.heroCtaWrap}>
              <View style={[styles.heroCtaBtn, { backgroundColor: tokens.heroBtnBg }]}>
                <Text style={[styles.heroCtaText, { color: tokens.heroBtnText }]}>Rezar o terço de hoje</Text>
                <Feather name="arrow-right" size={16} color={tokens.heroBtnText} />
              </View>
            </View>
          </LinearGradient>
        </Pressable>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.purpleSoft }]}>
            TODOS OS GRUPOS
          </Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {groups.map((group, idx) => {
              const isToday = group === today;
              return (
                <React.Fragment key={group}>
                  {idx > 0 && <View style={[styles.divider, { backgroundColor: colors.cardBorder }]} />}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={mysteryLabels[group] + ' · ' + mysteryDays(group, rosaryGroups) + (isToday ? ' · Hoje' : '')}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                    onPress={() => router.push({ pathname: '/(tabs)/rosary', params: { group } })}
                  >
                    <View style={[styles.iconTile, { backgroundColor: isToday ? tokens.purpleSoftBg : tokens.accentSoftBg }]}>
                      <RosaryIcon size={20} color={isToday ? colors.purpleSoft : colors.accent} />
                    </View>
                    <View style={styles.label}>
                      <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{mysteryLabels[group]}</Text>
                      <Text style={[styles.sub, { color: colors.textSecondary }]}>{mysteryDays(group, rosaryGroups)}</Text>
                    </View>
                    {isToday ? (
                      <View style={[styles.todayPill, { backgroundColor: tokens.purpleSoftBg }]}>
                        <Text style={[styles.todayText, { color: colors.purpleSoft }]}>Hoje</Text>
                      </View>
                    ) : (
                      <Feather name="chevron-right" size={19} color={colors.accent} />
                    )}
                  </Pressable>
                </React.Fragment>
              );
            })}
          </View>
        </View>

        <Button
          title={`Rezar o Rosário completo · ${decades} dezenas`}
          variant="secondary"
          arrow
          onPress={() => router.push({ pathname: '/(tabs)/rosary', params: { mode: 'complete' } })}
        />
      </ScrollView>
    </BrisaScreen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 16,
  },
  heroWrap: { borderRadius: 22, overflow: 'hidden', borderWidth: 1 },
  hero: { minHeight: 166, padding: 18, justifyContent: 'space-between', gap: 10 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 12, fontFamily: typography.semibold },
  heroTitle: { fontSize: 23, fontFamily: typography.bold, lineHeight: 27 },
  heroSub: { fontSize: 13.5, fontFamily: typography.interface, marginTop: 3, lineHeight: 19 },
  heroCtaWrap: { flexDirection: 'row', alignItems: 'center' },
  heroCtaBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  heroCtaText: { fontSize: 13.5, fontFamily: typography.bold },
  section: { gap: 9 },
  sectionTitle: { fontSize: 12, fontFamily: typography.bold, letterSpacing: 0.7, paddingHorizontal: 2 },
  cardGroup: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 64 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13, minHeight: 60 },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  label: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: typography.semibold, fontSize: 15.5 },
  sub: { fontFamily: typography.interface, fontSize: 12.5 },
  todayPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  todayText: { fontFamily: typography.semibold, fontSize: 11.5 },
  pressed: { opacity: 0.74 },
});
