import { useCallback, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Href, useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { BrandMark } from '../../src/components/BrandMark';
import { RosaryIcon } from '../../src/components/RosaryIcon';
import { typography } from '../../src/constants/typography';
import { useBrisaAppearance, useBrisaColors } from '../../src/services/brisaPreferences';
import { useVault } from '../../src/context/VaultAuthContext';
import { HOUR_NAMES_PT, type HourIndex } from '../../src/breviario';
import { localTodayISO } from '../../src/breviario/ui/format';

type Icon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const destinations: { title: string; short?: string; icon: Icon; path?: Href }[] = [
  { title: 'Início', icon: 'home-variant-outline' },
  { title: 'Exame', icon: 'cross', path: '/(tabs)/exam' },
  { title: 'Terço', icon: 'circle-multiple-outline', path: '/(tabs)/rosary-groups' },
  { title: 'Orações', short: 'Preces', icon: 'hands-pray', path: '/(tabs)/prayers' },
  { title: 'Breviário', short: 'Ofício', icon: 'book-cross', path: '/(tabs)/breviario' },
  { title: 'Liturgia', short: 'Missa', icon: 'book-open-variant-outline', path: '/(tabs)/liturgy' },
];

function hourForClock(date: Date): HourIndex {
  const hour = date.getHours();
  if (hour < 5) return 0;
  if (hour < 8) return 1;
  if (hour < 9) return 2;
  if (hour < 12) return 3;
  if (hour < 15) return 4;
  if (hour < 17) return 5;
  if (hour < 20) return 6;
  return 7;
}

export default function HomeScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const colors = useBrisaColors();
  const paper = useBrisaAppearance() === 'paper';
  const { width, height, fontScale } = useWindowDimensions();
  const { vault, generation } = useVault();
  const [barWidth, setBarWidth] = useState(width);
  const compactTabs = barWidth / fontScale < 300;
  const [now, setNow] = useState(() => new Date());
  const today = localTodayISO(now);
  const [completion, setCompletion] = useState<{ generation: number; date: string } | null>(null);
  const todayExamDone = !!generation && completion?.generation === generation && completion?.date === today;

  useFocusEffect(useCallback(() => {
    if (!generation) return;
    let current = true;
    void vault.isDailyExamComplete(today).then((done) => {
      if (current && vault.getAccessGeneration() === generation) setCompletion(done ? { generation, date: today } : null);
    }).catch(() => { if (current) setCompletion(null); });
    return () => { current = false; };
  }, [generation, today, vault]));
  const hour = hourForClock(now);
  const compact = height < 690 || width / fontScale < 300;

  useFocusEffect(useCallback(() => {
    const refresh = () => setNow(new Date());
    refresh();
    const timer = setInterval(refresh, 15000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []));

  // Dois toques rápidos abririam a mesma tela duas vezes; depois do primeiro, o Início já não está em foco.
  const open = (href: Href) => { if (navigation.isFocused()) router.push(href); };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.body} contentContainerStyle={[styles.content, compact && styles.compactContent]} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <BrandMark />
          <Pressable accessibilityRole="button" accessibilityLabel="Ajustes" onPress={() => open('/(tabs)/settings')} style={[styles.round, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Feather name="settings" size={22} color={colors.accent} />
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={todayExamDone ? 'Rever exame de hoje. Exame concluído.' : 'Iniciar exame de hoje'}
          onPress={() => open('/exam?mode=daily')}
          style={({ pressed }) => [styles.heroWrap, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={paper ? ['#E6DBEB', '#D4BDD9'] : ['#493655', '#685474', '#7A6389']}
            start={{ x: 0, y: 0.68 }}
            end={{ x: 1, y: 0.12 }}
            style={[styles.hero, compact && styles.heroCompact]}
          >
            {todayExamDone && <Feather name="check-circle" size={23} color={paper ? '#60456D' : '#F2D7A8'} />}
            <Text accessibilityRole="header" style={[styles.heroTitle, compact && styles.heroTitleCompact, { color: paper ? '#33233B' : '#FFF8ED' }]}>Exame de consciência</Text>
            <Text style={[styles.heroSub, { color: paper ? '#47344F' : '#F8ECDD' }]}>{todayExamDone ? 'O exame de hoje foi registrado' : 'Um momento para rever o dia'}</Text>
            <View style={styles.heroAction}>
              <Text style={[styles.label, { color: paper ? '#47344F' : '#FFF8ED' }]}>{todayExamDone ? 'Rever exame de hoje' : 'Iniciar exame de hoje'}</Text>
              <Feather name="arrow-right" size={17} color={paper ? '#60456D' : '#E7C891'} />
            </View>
          </LinearGradient>
        </Pressable>

        <View style={styles.prayerGroup}>
          <Text accessibilityRole="header" style={[styles.prayerHeading, { color: colors.textPrimary }]}>Para rezar hoje</Text>
          <View style={styles.shortcuts}>
            <Shortcut title="Breviário" subtitle={HOUR_NAMES_PT[hour]} compact={compact} icon="book-open-variant-outline" onPress={() => open({ pathname: '/breviario/hora', params: { data: localTodayISO(now), hora: String(hour) } })} />
            <Shortcut title="Terço" subtitle="Mistérios do dia" compact={compact} onPress={() => open('/(tabs)/rosary')} />
          </View>
        </View>

        <View style={[styles.list, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Access title="Preparar confissão" icon="book-cross" onPress={() => open('/confession')} />
          <View style={[styles.separator, { backgroundColor: colors.cardBorder }]} />
          <Access title="Cofre privado" icon="lock-outline" onPress={() => open('/(tabs)/sins')} />
        </View>
      </ScrollView>

      <View onLayout={({ nativeEvent }) => setBarWidth(nativeEvent.layout.width)} style={[styles.bar, { backgroundColor: colors.cardElevated, borderColor: colors.cardBorder }]}>
        {destinations.map(({ title, short, icon, path }) => (
          <Pressable
            key={title}
            accessibilityRole="tab"
            accessibilityLabel={title}
            accessibilityState={{ selected: !path }}
            onPress={path ? () => open(path) : undefined}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
          >
            {title === 'Terço'
              ? <RosaryIcon size={21} color={colors.textSecondary} />
              : <MaterialCommunityIcons name={icon} size={21} color={path ? colors.textSecondary : colors.accent} />}
            <Text testID="brisa-tab-label" numberOfLines={1} maxFontSizeMultiplier={1.1} adjustsFontSizeToFit minimumFontScale={0.75} style={[styles.tabLabel, { color: path ? colors.textSecondary : colors.accent }]}>{compactTabs ? short ?? title : title}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

function Shortcut({ title, subtitle, icon, onPress, compact }: { title: string; subtitle: string; icon?: Icon; onPress: () => void; compact: boolean }) {
  const colors = useBrisaColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title + ', ' + subtitle} onPress={onPress} style={({ pressed }) => [styles.shortcut, compact && styles.shortcutCompact, { borderColor: colors.cardBorder, backgroundColor: icon ? colors.card : colors.cardSoft }, pressed && styles.pressed]}>
      {icon ? <MaterialCommunityIcons name={icon} color={colors.accent} size={compact ? 22 : 30} /> : <RosaryIcon color={colors.accent} size={compact ? 22 : 30} />}
      <Text style={[styles.shortcutTitle, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.small, { color: colors.textSecondary }]}>{subtitle}</Text>
    </Pressable>
  );
}

function Access({ title, subtitle, icon, onPress }: { title: string; subtitle?: string; icon: Icon; onPress: () => void }) {
  const colors = useBrisaColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      onPress={onPress}
      style={({ pressed }) => [styles.access, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} color={colors.accent} size={24} />
      <View style={styles.accessText}>
        <Text style={[styles.label, { color: colors.textPrimary }]}>{title}</Text>
        {subtitle && <Text style={[styles.small, { color: colors.textSecondary }]}>{subtitle}</Text>}
      </View>
      <Feather name="chevron-right" color={colors.accent} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1 },
  content: { flexGrow: 1, width: '100%', maxWidth: 650, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  compactContent: { gap: 7, paddingVertical: 5 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  round: { flexShrink: 0, minWidth: 48, minHeight: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  heroWrap: { borderRadius: 24, overflow: 'hidden', flexGrow: 3 },
  hero: { padding: 20, flexGrow: 1, justifyContent: 'center', gap: 7 },
  heroCompact: { padding: 12, gap: 4 },
  heroTitleCompact: { fontSize: 22 },
  heroTitle: { fontSize: 30, fontFamily: typography.bold, maxWidth: 310 },
  heroSub: { fontFamily: typography.interface, fontSize: 14 },
  heroAction: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 3, marginTop: 4 },
  label: { fontSize: 15, fontFamily: typography.semibold, flexShrink: 1 },
  prayerGroup: { gap: 11, flexGrow: 3 },
  prayerHeading: { fontSize: 19, fontFamily: typography.bold },
  shortcuts: { flexGrow: 1, flexDirection: 'row', gap: 12 },
  shortcutCompact: { minHeight: 72, padding: 8, gap: 3 },
  shortcut: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 16, gap: 6, minHeight: 112, padding: 14, justifyContent: 'center' },
  shortcutTitle: { fontFamily: typography.semibold, fontSize: 17 },
  small: { fontFamily: typography.interface, fontSize: 13 },
  list: { flexGrow: 2, borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  access: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 13, padding: 9, minHeight: 48 },
  accessText: { flex: 1, gap: 3 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 51 },
  bar: { width: '96%', maxWidth: 650, alignSelf: 'center', marginTop: 3, marginBottom: 4, borderWidth: 1, borderRadius: 20, flexDirection: 'row', paddingVertical: 4, paddingHorizontal: 1 },
  tab: { flex: 1, minHeight: 49, minWidth: 0, paddingHorizontal: 1, alignItems: 'center', justifyContent: 'center', gap: 3 },
  tabLabel: { fontFamily: typography.semibold, fontSize: 11, textAlign: 'center', maxWidth: '100%' },
  pressed: { opacity: 0.72 },
});
