import { useCallback, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { type Href, useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { BrandMark } from '../../src/components/BrandMark';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { RosaryIcon } from '../../src/components/RosaryIcon';
import { typography } from '../../src/constants/typography';
import { useVault } from '../../src/context/VaultAuthContext';
import { useBrisaColors, useBrisaPreferences, useBrisaTokens } from '../../src/services/brisaPreferences';
import { useExamStatus } from '../../src/services/examStatus';
import { HOUR_NAMES_PT, type HourIndex } from '../../src/breviario';
import { COLOR_SWATCH, localTodayISO } from '../../src/breviario/ui/format';
import { countPrayed, usePrayedHours } from '../../src/breviario/ui/progress';
import { mysteryForDay, mysteryLabels } from '../../src/content/rosarySchedule';
import { queryDay, type Catalog } from '../../src/liturgy/catalog';
import liturgyRaw from '../../src/liturgy/data.json';

type Icon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const catalog = liturgyRaw as unknown as Catalog;
const liturgySwatches = { ...COLOR_SWATCH, gold: '#DDB66F' };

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

function formatShortHeaderDate(date: Date): string {
  const raw = date.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
  return raw.replace(/\./g, '').replace(/^./, (c) => c.toUpperCase());
}

export default function HomeScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const { width, fontScale } = useWindowDimensions();
  const { lastDaily } = useExamStatus();
  const { generation } = useVault();
  const { preferences: { rosaryGroups } } = useBrisaPreferences();
  const [barWidth, setBarWidth] = useState(width);
  const compactTabs = barWidth / fontScale < 300;
  const [now, setNow] = useState(() => new Date());
  const today = localTodayISO(now);
  const todayExamDone = lastDaily === today;
  const hour = hourForClock(now);
  const [prayedMask] = usePrayedHours(today);
  const prayedCount = countPrayed(prayedMask);
  const todayMystery = mysteryLabels[mysteryForDay(now, rosaryGroups)];
  const todayLiturgy = useMemo(() => queryDay(catalog, today), [today]);

  const liturgySubtitle = useMemo(() => {
    if (todayLiturgy.status !== 'dia') return 'Leituras da Missa do dia';
    const day = todayLiturgy.day;
    const gospel = day.forms[0]?.readings.find((r) => r.kind === 'gospel');
    return [day.season, gospel ? 'Evangelho ' + gospel.reference : day.title].filter(Boolean).join(' · ');
  }, [todayLiturgy]);

  const liturgyDotColor =
    todayLiturgy.status === 'dia' && todayLiturgy.day.color
      ? liturgySwatches[todayLiturgy.day.color]
      : colors.purpleSoft;

  const headerSubtitle = useMemo(() => {
    const base = formatShortHeaderDate(now);
    if (todayLiturgy.status === 'dia' && todayLiturgy.day.season) {
      return `${base} · ${todayLiturgy.day.season}`;
    }
    return base;
  }, [now, todayLiturgy]);

  useFocusEffect(useCallback(() => {
    const refresh = () => setNow(new Date());
    refresh();
    const timer = setInterval(refresh, 15000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []));

  const open = (href: Href) => { if (navigation.isFocused()) router.push(href); };

  return (
    <BrisaScreen>
      <ScrollView style={styles.body} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <BrandMark subtitle={headerSubtitle} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ajustes"
            onPress={() => open('/(tabs)/settings')}
            style={({ pressed }) => [
              styles.round,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
              pressed && styles.pressed,
            ]}
          >
            <Feather name="settings" size={20} color={colors.accent} />
          </Pressable>
        </View>

        {/* Cartão principal com altura fixa estável: concluir o exame nunca faz o cartão pular */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={todayExamDone ? 'Rever exame de hoje. Exame concluído.' : 'Iniciar exame de hoje'}
          onPress={() => open('/exam?mode=daily')}
          style={({ pressed }) => [styles.heroWrap, { borderColor: tokens.heroBorder }, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={[...tokens.heroGradient]}
            start={{ x: 0, y: 0.1 }}
            end={{ x: 1, y: 0.95 }}
            style={styles.hero}
          >
            <View style={styles.heroTopRow}>
              <View style={[styles.statusPill, { backgroundColor: todayExamDone ? tokens.successBg : tokens.heroPillBg }]}>
                {todayExamDone && <Feather name="check" size={13} color={colors.success} />}
                <Text style={[styles.statusPillText, { color: todayExamDone ? colors.success : tokens.heroPillText }]}>
                  {todayExamDone ? 'Concluído hoje' : 'Exame diário · ~5 min'}
                </Text>
              </View>
            </View>

            <View>
              <Text accessibilityRole="header" style={[styles.heroTitle, { color: tokens.heroTitle }]}>
                Exame de consciência
              </Text>
              <Text numberOfLines={2} style={[styles.heroSub, { color: tokens.heroSub }]}>
                {todayExamDone ? 'Registrado com segurança neste aparelho' : 'Um momento sereno para rever o dia'}
              </Text>
            </View>

            <View style={styles.heroCtaWrap}>
              <View style={[styles.heroCtaBtn, { backgroundColor: tokens.heroBtnBg }]}>
                <Text style={[styles.heroCtaText, { color: tokens.heroBtnText }]}>
                  {todayExamDone ? 'Rever exame de hoje' : 'Iniciar exame de hoje'}
                </Text>
                <Feather name="arrow-right" size={16} color={tokens.heroBtnText} />
              </View>
            </View>
          </LinearGradient>
        </Pressable>

        {/* Para rezar hoje: Breviário + Terço + Liturgia de hoje integrados */}
        <View style={styles.section}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.purpleSoft }]}>
            PARA REZAR HOJE
          </Text>
          <View style={styles.shortcuts}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Breviário, ${HOUR_NAMES_PT[hour]}`}
              onPress={() => open({ pathname: '/breviario/hora', params: { data: localTodayISO(now), hora: String(hour) } })}
              style={({ pressed }) => [
                styles.shortcut,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.shortcutTop}>
                <View style={[styles.iconTile, { backgroundColor: tokens.accentSoftBg }]}>
                  <MaterialCommunityIcons name="book-cross" color={colors.accent} size={20} />
                </View>
                <View style={[styles.miniPill, { backgroundColor: tokens.accentSoftBg }]}>
                  <Text style={[styles.miniPillText, { color: colors.accent }]}>Agora</Text>
                </View>
              </View>
              <View>
                <Text style={[styles.shortcutTitle, { color: colors.textPrimary }]}>Breviário</Text>
                <Text numberOfLines={1} style={[styles.small, { color: colors.textSecondary }]}>
                  {HOUR_NAMES_PT[hour]}{prayedCount > 0 ? ` · ${prayedCount}/8` : ''}
                </Text>
              </View>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Terço, ${todayMystery}`}
              onPress={() => open('/(tabs)/rosary')}
              style={({ pressed }) => [
                styles.shortcut,
                { backgroundColor: colors.card, borderColor: colors.cardBorder },
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.shortcutTop}>
                <View style={[styles.iconTile, { backgroundColor: tokens.purpleSoftBg }]}>
                  <RosaryIcon color={colors.purpleSoft} size={20} />
                </View>
                <View style={[styles.miniPill, { backgroundColor: tokens.purpleSoftBg }]}>
                  <Text style={[styles.miniPillText, { color: colors.purpleSoft }]}>Hoje</Text>
                </View>
              </View>
              <View>
                <Text style={[styles.shortcutTitle, { color: colors.textPrimary }]}>Terço</Text>
                <Text numberOfLines={1} style={[styles.small, { color: colors.textSecondary }]}>
                  {todayMystery}
                </Text>
              </View>
            </Pressable>
          </View>

          <View style={[styles.list, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Liturgia de hoje"
              onPress={() => open('/(tabs)/liturgy')}
              style={({ pressed }) => [styles.access, pressed && styles.pressed]}
            >
              <View style={[styles.iconTile, { backgroundColor: tokens.purpleSoftBg }]}>
                <MaterialCommunityIcons name="book-open-variant-outline" color={colors.purpleSoft} size={20} />
              </View>
              <View style={styles.accessText}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>Liturgia de hoje</Text>
                <View style={styles.liturgyRow}>
                  <View style={[styles.litDot, { backgroundColor: liturgyDotColor }]} />
                  <Text numberOfLines={1} style={[styles.small, styles.flexShrink, { color: colors.textSecondary }]}>
                    {liturgySubtitle}
                  </Text>
                </View>
              </View>
              <Feather name="chevron-right" color={colors.accent} size={19} />
            </Pressable>
          </View>
        </View>

        {/* Confissão e privacidade */}
        <View style={styles.section}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.purpleSoft }]}>
            CONFISSÃO E PRIVACIDADE
          </Text>
          <View style={[styles.list, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Preparar confissão"
              onPress={() => open('/confession')}
              style={({ pressed }) => [styles.access, pressed && styles.pressed]}
            >
              <View style={[styles.iconTile, { backgroundColor: tokens.accentSoftBg }]}>
                <MaterialCommunityIcons name="shield-outline" color={colors.accent} size={20} />
              </View>
              <View style={styles.accessText}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>Preparar confissão</Text>
                <Text style={[styles.small, { color: colors.textSecondary }]}>Exame, guia e anotações</Text>
              </View>
              <Feather name="chevron-right" color={colors.accent} size={19} />
            </Pressable>

            <View style={[styles.separator, { backgroundColor: colors.cardBorder }]} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cofre privado"
              onPress={() => open('/(tabs)/sins')}
              style={({ pressed }) => [styles.access, pressed && styles.pressed]}
            >
              <View style={[styles.iconTile, { backgroundColor: tokens.purpleSoftBg }]}>
                <MaterialCommunityIcons name="lock-outline" color={colors.purpleSoft} size={20} />
              </View>
              <View style={styles.accessText}>
                <Text style={[styles.label, { color: colors.textPrimary }]}>Cofre privado</Text>
                <Text style={[styles.small, { color: colors.textSecondary }]}>
                  {generation > 0 ? 'Desbloqueado nesta sessão' : 'Protegido pela senha do celular'}
                </Text>
              </View>
              <View style={[styles.miniPill, { backgroundColor: generation > 0 ? tokens.successBg : colors.cardElevated }]}>
                <Text style={[styles.miniPillText, { color: generation > 0 ? colors.success : colors.textSecondary }]}>
                  {generation > 0 ? 'Aberto' : 'Bloqueado'}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>
      </ScrollView>

      <View
        onLayout={({ nativeEvent }) => setBarWidth(nativeEvent.layout.width)}
        style={[styles.bar, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
      >
        {destinations.map(({ title, short, icon, path }) => {
          const active = !path;
          return (
            <Pressable
              key={title}
              accessibilityRole="tab"
              accessibilityLabel={title}
              accessibilityState={{ selected: active }}
              onPress={path ? () => open(path) : undefined}
              style={({ pressed }) => [
                styles.tab,
                active && { backgroundColor: tokens.purpleSoftBg },
                pressed && styles.pressed,
              ]}
            >
              {title === 'Terço'
                ? <RosaryIcon size={20} color={active ? colors.accent : colors.textMuted} />
                : <MaterialCommunityIcons name={icon} size={20} color={active ? colors.accent : colors.textMuted} />}
              <Text
                testID="brisa-tab-label"
                numberOfLines={1}
                maxFontSizeMultiplier={1.1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                style={[styles.tabLabel, { color: active ? colors.accent : colors.textMuted }]}
              >
                {compactTabs ? short ?? title : title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </BrisaScreen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    gap: 15,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  round: {
    flexShrink: 0,
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroWrap: { borderRadius: 22, overflow: 'hidden', borderWidth: 1 },
  hero: { minHeight: 168, padding: 18, justifyContent: 'space-between', gap: 10 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', minHeight: 26 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: { fontSize: 12, fontFamily: typography.semibold },
  heroTitle: { fontSize: 24, fontFamily: typography.bold, lineHeight: 28 },
  heroSub: { fontFamily: typography.interface, fontSize: 13.5, marginTop: 3, lineHeight: 19 },
  heroCtaWrap: { flexDirection: 'row', alignItems: 'center' },
  heroCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  heroCtaText: { fontSize: 13.5, fontFamily: typography.bold },
  section: { gap: 9 },
  sectionTitle: { fontSize: 12, fontFamily: typography.bold, letterSpacing: 0.7, paddingHorizontal: 2 },
  shortcuts: { flexDirection: 'row', gap: 10 },
  shortcut: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: 18,
    padding: 13,
    gap: 10,
    minHeight: 108,
    justifyContent: 'space-between',
  },
  shortcutTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  iconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  miniPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  miniPillText: { fontSize: 11, fontFamily: typography.semibold },
  shortcutTitle: { fontFamily: typography.bold, fontSize: 15.5 },
  small: { fontFamily: typography.interface, fontSize: 12.5, marginTop: 1 },
  flexShrink: { flexShrink: 1 },
  liturgyRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 1 },
  litDot: { width: 9, height: 9, borderRadius: 5, flexShrink: 0 },
  list: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  access: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, minHeight: 60 },
  accessText: { flex: 1, minWidth: 0, gap: 1 },
  label: { fontSize: 15, fontFamily: typography.semibold, flexShrink: 1 },
  separator: { height: StyleSheet.hairlineWidth, marginLeft: 64 },
  bar: {
    width: '95%',
    maxWidth: 650,
    alignSelf: 'center',
    marginTop: 4,
    marginBottom: 6,
    borderWidth: 1,
    borderRadius: 20,
    flexDirection: 'row',
    paddingVertical: 5,
    paddingHorizontal: 4,
    gap: 2,
  },
  tab: {
    flex: 1,
    minHeight: 48,
    minWidth: 0,
    borderRadius: 14,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: { fontFamily: typography.semibold, fontSize: 10.5, textAlign: 'center', maxWidth: '100%' },
  pressed: { opacity: 0.74 },
});
