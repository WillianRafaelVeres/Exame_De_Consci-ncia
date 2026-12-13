import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../src/constants/theme';
import { typography } from '../../src/constants/typography';
import { useBrisaAppearance, useBrisaColors, useBrisaPreferences } from '../../src/services/brisaPreferences';
import { HOUR_NAMES_PT, type Day, type HourIndex } from '../../src/breviario';
import { useBreviarioDay } from '../../src/breviario/ui/hooks';
import {
  createCurrentCalendar, type CalendarField, type CurrentCalendarDay, type CurrentCalendarResult,
  type CurrentCelebration, type CurrentColor, type CurrentRank, type CurrentSeason,
} from '../../src/breviario/currentCalendar';
import currentCalendarData from '../../src/breviario/current-calendar-data.json';
import { countPrayed, isPrayed, usePrayedHours } from '../../src/breviario/ui/progress';
import { LanguagePicker } from '../../src/breviario/ui/LanguagePicker';
import {
  COLOR_NAMES,
  COLOR_SWATCH,
  SEASON_SHORT,
  addDays,
  formatLongDate,
  formatNumericDate,
  formatRank,
  localTodayISO,
  parseOfficeDate,
  titleOf,
} from '../../src/breviario/ui/format';

const queryCurrentCalendar = createCurrentCalendar(currentCalendarData.brisaCurrentCalendar);

const HOUR_INFO: { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; sub: string }[] = [
  { icon: 'weather-night', sub: 'Salmos e lições' },
  { icon: 'weather-sunset-up', sub: 'Louvor da aurora' },
  { icon: 'white-balance-sunny', sub: 'Início do trabalho' },
  { icon: 'clock-time-nine-outline', sub: 'Meio da manhã' },
  { icon: 'clock-time-twelve-outline', sub: 'Meio-dia' },
  { icon: 'clock-time-three-outline', sub: 'Meio da tarde' },
  { icon: 'weather-sunset-down', sub: 'Oração da tarde' },
  { icon: 'moon-waning-crescent', sub: 'Antes do repouso' },
];

/** Hora do Ofício que corresponde, aproximadamente, à hora do relógio. */
function hourForClock(d: Date): HourIndex {
  const h = d.getHours();
  if (h < 5) return 0;
  if (h < 8) return 1;
  if (h < 9) return 2;
  if (h < 12) return 3;
  if (h < 15) return 4;
  if (h < 17) return 5;
  if (h < 20) return 6;
  return 7;
}

export default function BreviarioScreen() {
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const singleColumn = width < 365 || width / fontScale < 360;
  const colors = useBrisaColors();
  const appearance = useBrisaAppearance();
  const styles = useMemo(() => makeStyles(colors, appearance === 'paper'), [colors, appearance]);
  const { data, retorno } = useLocalSearchParams<{ data?: string; retorno?: string }>();
  const [selectedDate, setSelectedDate] = useState(() => parseOfficeDate(data));
  const [retry, setRetry] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const today = localTodayISO(now);
  const date = selectedDate ?? today;
  const isToday = date === today;
  const fullDate = capitalize(formatLongDate(date));
  const currentHour = isToday ? hourForClock(now) : null;
  const result = useBreviarioDay(date, retry);
  const day = result.state === 'ready' && result.data.day.date === date ? result.data.day : null;
  const loading = result.state === 'loading' || (result.state === 'ready' && day === null);
  const [prayedMask] = usePrayedHours(date);
  const { preferences, ready: preferencesReady } = useBrisaPreferences();

  useLayoutEffect(() => {
    const incoming = parseOfficeDate(data);
    const refreshed = new Date();
    setNow(refreshed);
    setSelectedDate(incoming === localTodayISO(refreshed) ? null : incoming);
  }, [data, retorno]);

  useFocusEffect(useCallback(() => {
    const refresh = () => setNow(new Date());
    refresh();
    const timer = setInterval(refresh, 15000);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []));

  const shiftDate = (offset: number) => {
    setSelectedDate((previous) => {
      const next = addDays(previous ?? today, offset);
      return next === today ? null : next;
    });
  };
  const backToToday = () => {
    setNow(new Date());
    setSelectedDate(null);
  };

  const openHour = (hour: HourIndex) =>
    router.push({ pathname: '/breviario/hora', params: { data: date, hora: String(hour) } });

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>

      <View style={styles.dateBar}>
        <TouchableOpacity
          onPress={() => shiftDate(-1)}
          accessibilityRole="button"
          style={styles.dateArrow}
          accessibilityLabel="Dia anterior"
        >
          <Feather name="chevron-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.dateCenter}
          onPress={backToToday}
          disabled={isToday}
          accessibilityRole="button"
          accessibilityLabel={isToday ? fullDate + '. Hoje' : 'Voltar para hoje. ' + fullDate}
        >
          <Text style={styles.dateText}>{fullDate}</Text>
          <Text style={[styles.dateHint, !isToday && styles.dateHintAction]}>
            {isToday ? 'Hoje' : 'Toque para voltar a hoje'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => shiftDate(1)}
          accessibilityRole="button"
          style={styles.dateArrow}
          accessibilityLabel="Próximo dia"
        >
          <Feather name="chevron-right" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView testID="brisa-hours-body" style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        {preferencesReady && (preferences.calendar === 'current'
          ? <CurrentCalendarCard result={queryCurrentCalendar(date)} styles={styles} />
          : day && <LegacyCalendarCard day={day} styles={styles} />)}

        {loading && (
          <View style={styles.center}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.muted}>Abrindo o Breviário…</Text>
          </View>
        )}

        {result.state === 'unavailable' && (
          <Notice styles={styles} iconColor={colors.accent} icon="smartphone" title="Disponível no celular" text={result.message} />
        )}

        {result.state === 'error' && (
          <Notice styles={styles} iconColor={colors.accent} icon="alert-circle" title="Algo deu errado" text={result.message}>
            <TouchableOpacity style={styles.retryButton} onPress={() => setRetry((n) => n + 1)}>
              <Text style={styles.retryText}>Tentar novamente</Text>
            </TouchableOpacity>
          </Notice>
        )}

        {result.state === 'out-of-range' && (
          <Notice
            styles={styles}
            iconColor={colors.accent}
            icon="calendar"
            title="Data fora do período"
            text={`O Breviário deste app cobre de ${formatNumericDate(result.info.rangeStart)} a ${formatNumericDate(result.info.rangeEnd)}.`}
          >
            <TouchableOpacity style={styles.retryButton} onPress={backToToday}>
              <Text style={styles.retryText}>Voltar para hoje</Text>
            </TouchableOpacity>
          </Notice>
        )}

        {day && (
          <>
            <Text style={styles.officeLabel}>Ofício: edição de 1962</Text>
            <HoursProgress count={countPrayed(prayedMask)} styles={styles} />
            <View style={styles.readingTools}>
              <View style={[styles.languageBar, singleColumn && styles.fullLanguageBar]}><LanguagePicker showLabel /></View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Como rezar o Breviário"
                style={styles.iconButton}
                onPress={() => router.push('/breviario/guia')}
              >
                <Feather name="compass" size={21} color={colors.accent} />
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Sobre os textos e créditos"
                style={styles.iconButton}
                onPress={() => router.push('/breviario/creditos')}
              >
                <Feather name="info" size={21} color={colors.accent} />
              </TouchableOpacity>
            </View>
            <View style={styles.hourGrid}>
            {HOUR_NAMES_PT.map((name, i) => {
              const hour = i as HourIndex;
              const active = hour === currentHour;
              const done = isPrayed(prayedMask, hour);
              const sub =
                hour === 6 && day.vespers.kind === 'first'
                  ? `I Vésperas: ${titleOf(day.vespers)}`
                  : HOUR_INFO[i].sub;
              return (
                <TouchableOpacity
                  key={name}
                  style={[styles.hourCard, singleColumn && styles.fullHourCard, active && styles.hourCardActive]}
                  onPress={() => openHour(hour)}
                  activeOpacity={0.78}
                  accessibilityRole="button"
                  accessibilityLabel={name + '. ' + sub + (active ? '. Agora' : '') + (done ? '. Rezada' : '')}
                >
                  <View style={[styles.hourIcon, active && styles.hourIconActive]}>
                    <MaterialCommunityIcons name={HOUR_INFO[i].icon} size={22} color={colors.accent} />
                  </View>
                  <View style={styles.hourText}>
                    <View style={styles.hourTitleRow}>
                      <Text style={styles.hourTitle}>{name}</Text>
                      {active && <Text style={styles.nowPill}>Agora</Text>}
                    </View>
                    <Text style={styles.hourSub}>
                      {sub}
                    </Text>
                  </View>
                  {done ? (
                    <Feather name="check-circle" size={20} color={colors.success} />
                  ) : (
                    <Feather name="chevron-right" size={20} color={colors.textMuted} />
                  )}
                </TouchableOpacity>
              );
            })}

            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type HoursStyles = ReturnType<typeof makeStyles>;

function LegacyCalendarCard({ day, styles }: { day: Day; styles: HoursStyles }) {
  const comms = day.commemorations;
  return (
    <View style={styles.dayCard}>
      <Text style={styles.calendarLabel}>Calendário Romano de 1962</Text>
      <View style={styles.dayMeta}>
        <View style={[styles.colorDot, { backgroundColor: COLOR_SWATCH[day.color] }]} />
        <Text style={styles.dayMetaText}>
          {COLOR_NAMES[day.color]} · {formatRank(day.rankLa)} · {SEASON_SHORT[day.season]}
        </Text>
      </View>
      <Text accessibilityRole="header" style={styles.dayTitle}>{titleOf(day)}</Text>
      {day.titlePt && day.titlePt !== day.titleLa ? <Text style={styles.dayLatin}>{day.titleLa}</Text> : null}
      {comms.length > 0 && (
        <View style={styles.comms}>
          {comms.map((c, i) => (
            <Text key={i} style={styles.commText}>
              Comemoração: {c.pt ?? c.la}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const rankNames: Record<CurrentRank, string> = {
  solenidade: 'Solenidade', festa: 'Festa', memoria: 'Memória',
  memoria_facultativa: 'Memória facultativa', domingo: 'Domingo', feria: 'Féria',
};

const currentSeasonNames: Record<CurrentSeason, string> = {
  advento: 'Advento', natal: 'Natal', quaresma: 'Quaresma', triduo: 'Tríduo Pascal',
  pascoa: 'Tempo Pascal', tempo_comum: 'Tempo Comum',
};

const currentColorStyles: Record<CurrentColor, { label: string; swatch: string }> = {
  branco: { label: COLOR_NAMES.white, swatch: COLOR_SWATCH.white },
  vermelho: { label: COLOR_NAMES.red, swatch: COLOR_SWATCH.red },
  verde: { label: COLOR_NAMES.green, swatch: COLOR_SWATCH.green },
  roxo: { label: COLOR_NAMES.violet, swatch: COLOR_SWATCH.violet },
  rosa: { label: COLOR_NAMES.rose, swatch: COLOR_SWATCH.rose },
  preto: { label: COLOR_NAMES.black, swatch: COLOR_SWATCH.black },
  dourado: { label: 'Dourado', swatch: '#DDB66F' },
};

function labelField<T>(field: CalendarField<T>, format: (value: T) => string, unknown: string) {
  if (field.status === 'nao_se_aplica') return null;
  return field.value === null ? unknown : format(field.value);
}

function CurrentCelebrationDetails({ celebration, styles, principal = false }: {
  celebration: CurrentCelebration; styles: HoursStyles; principal?: boolean;
}) {
  const title = labelField(celebration.title, (name) => name, 'Celebração não confirmada');
  const rank = labelField(celebration.rank, (value) => rankNames[value], 'Grau não confirmado');
  const colors = labelField(celebration.colors, (values) => values.map((color) => currentColorStyles[color].label).join(' ou '), 'Cor não confirmada');
  return (
    <>
      {title && <Text accessibilityRole={principal ? 'header' : undefined} style={principal ? styles.dayTitle : styles.commText}>{title}</Text>}
      {(rank || colors) && (
        <View style={styles.dayMeta}>
          {celebration.colors.value?.map((color) => (
            <View key={color} style={[styles.colorDot, { backgroundColor: currentColorStyles[color].swatch }]} />
          ))}
          <Text style={styles.dayMetaText}>{[colors, rank].filter(Boolean).join(' · ')}</Text>
        </View>
      )}
    </>
  );
}

function CurrentCalendarCard({ result, styles }: { result: CurrentCalendarResult; styles: HoursStyles }) {
  const day = result.kind === 'ok' ? result.day : null;
  const message = result.kind === 'fora_da_cobertura' || result.kind === 'data_invalida'
    ? 'Calendário atual do Brasil indisponível para esta data.'
    : 'Calendário atual do Brasil ainda não disponível nesta versão.';
  return (
    <View style={styles.dayCard}>
      <Text style={styles.calendarLabel}>Romano atual (Brasil)</Text>
      {day ? (
        <>
          <CurrentCelebrationDetails celebration={day.principal} principal styles={styles} />
          <CurrentSeasonDetails day={day} styles={styles} />
          {day.optional === null && <Text style={styles.commText}>Celebrações facultativas não confirmadas.</Text>}
          {day.optional?.map((celebration) => (
            <View key={celebration.id} style={styles.comms}>
              <Text style={styles.dayMetaText}>Celebração facultativa</Text>
              <CurrentCelebrationDetails celebration={celebration} styles={styles} />
            </View>
          ))}
        </>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite" style={styles.dayMetaText}>{message}</Text>
          {result.kind === 'fora_da_cobertura' && result.coverage.map(({ from, to }) => (
            <Text key={from} style={styles.dayMetaText}>Período disponível de {formatNumericDate(from)} a {formatNumericDate(to)}.</Text>
          ))}
        </>
      )}
    </View>
  );
}

function CurrentSeasonDetails({ day, styles }: { day: CurrentCalendarDay; styles: HoursStyles }) {
  const season = labelField(day.season, (value) => currentSeasonNames[value], 'Tempo litúrgico não confirmado');
  const week = labelField(day.seasonWeek, (value) => value + 'ª semana', 'Semana não confirmada');
  const label = [season, week].filter(Boolean).join(' · ');
  return label ? <Text style={styles.dayMetaText}>{label}</Text> : null;
}

function HoursProgress({ count, styles }: { count: number; styles: HoursStyles }) {
  if (!count) return null;
  return (
    <View style={styles.progressRow}>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${(100 * count) / 8}%` }]} />
      </View>
      <Text style={styles.progressText}>
        {count === 8 ? 'Todas as horas rezadas' : `${count} de 8 horas rezadas`}
      </Text>
    </View>
  );
}

function Notice({
  styles,
  iconColor,
  icon,
  title,
  text,
  children,
}: {
  styles: HoursStyles;
  iconColor: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.notice}>
      <Feather name={icon} size={26} color={iconColor} />
      <Text style={styles.noticeTitle}>{title}</Text>
      <Text style={styles.noticeText}>{text}</Text>
      {children}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>, paper: boolean) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  readingTools: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 2, marginTop: 8, marginBottom: 8 },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  dateArrow: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  dateCenter: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 5, paddingHorizontal: 4 },
  dateText: { color: colors.textPrimary, fontSize: 18, fontFamily: typography.semibold, textAlign: 'center' },
  languageBar: { flex: 1, minWidth: 0 },
  fullLanguageBar: { flexBasis: '100%' },
  dateHint: { color: colors.textMuted, fontSize: theme.fontSize.xs, marginTop: 2 },
  dateHintAction: { color: colors.accent, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24 },
  center: { alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.xxl },
  muted: { color: colors.textMuted, fontSize: theme.fontSize.sm },
  dayCard: {
    backgroundColor: colors.cardSoft,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.purpleSoft,
    padding: theme.spacing.md,
    gap: 7,
  },
  calendarLabel: { color: colors.purpleSoft, fontFamily: typography.reading, fontSize: 15 },
  officeLabel: { color: colors.textSecondary, fontFamily: typography.semibold, fontSize: 14, marginTop: 12 },
  dayMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.purpleSoft,
  },
  dayMetaText: { color: colors.textSecondary, fontSize: theme.fontSize.sm, flexShrink: 1 },
  dayTitle: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.lg,
    fontFamily: typography.bold,
  },
  dayLatin: { color: colors.textMuted, fontSize: theme.fontSize.sm, fontStyle: 'italic', marginTop: 4 },
  comms: { marginTop: theme.spacing.sm, gap: 2 },
  commText: { color: colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 19 },
  progressRow: { marginTop: theme.spacing.md, gap: 6 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: colors.cardSoft, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: colors.success },
  progressText: { color: colors.textSecondary, fontSize: theme.fontSize.xs, fontWeight: '700' },
  hourGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 7, rowGap: 5 },
  hourCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
    marginBottom: theme.spacing.sm,
  },
  fullHourCard: { width: '100%', marginBottom: 2 },
  hourCardActive: { borderColor: colors.purpleSoft, backgroundColor: paper ? colors.cardSoft : '#40324D' },
  hourIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: 'rgba(231,200,145,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(231,200,145,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hourIconActive: { backgroundColor: 'rgba(231,200,145,0.2)' },
  hourText: { flex: 1 },
  hourTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  hourTitle: { color: colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800' },
  nowPill: {
    color: colors.background,
    backgroundColor: colors.accent,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  hourSub: { color: colors.textSecondary, fontSize: theme.fontSize.sm, marginTop: 2, lineHeight: 18 },
  footerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  footerText: { color: colors.textMuted, fontSize: theme.fontSize.sm },
  notice: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  noticeTitle: { color: colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800' },
  noticeText: { color: colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 20, textAlign: 'center' },
  retryButton: {
    backgroundColor: colors.accent,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    marginTop: theme.spacing.sm,
  },
  retryText: { color: colors.background, fontWeight: '800', fontSize: theme.fontSize.sm },
});
