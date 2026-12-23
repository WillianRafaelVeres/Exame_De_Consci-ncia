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
import { useSelectedDay } from '../../src/breviario/ui/useToday';
import {
  createCurrentCalendar, type CalendarField, type CurrentCalendarDay, type CurrentCalendarResult,
  type CurrentCelebration, type CurrentColor, type CurrentRank, type CurrentSeason,
} from '../../src/breviario/currentCalendar';
import currentCalendarData from '../../src/breviario/current-calendar-data.json';
import { countPrayed, isPrayed, usePrayedHours } from '../../src/breviario/ui/progress';
import { LanguagePicker } from '../../src/breviario/ui/LanguagePicker';
import { useBreviarioPrefs } from '../../src/breviario/ui/prefs';
import { HOURS_GRID, hoursGrid } from '../../src/breviario/ui/hoursGrid';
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

const HOUR_ROWS: HourIndex[][] = [[0, 1], [2, 3], [4, 5], [6, 7]];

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
  const colors = useBrisaColors();
  const appearance = useBrisaAppearance();
  const [{ fontScale: textScale }] = useBreviarioPrefs();
  const styles = useMemo(() => makeStyles(colors, appearance === 'paper', textScale), [colors, appearance, textScale]);
  const { columns, showIcon } = hoursGrid(width, textScale * fontScale);
  const rows = columns === 2 ? HOUR_ROWS : HOUR_ROWS.flat().map((hour) => [hour]);
  const { data, retorno } = useLocalSearchParams<{ data?: string; retorno?: string }>();
  const [retry, setRetry] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const today = localTodayISO(now);
  const [selectedDate, setSelectedDate] = useSelectedDay(today, () => parseOfficeDate(data));
  const date = selectedDate ?? today;
  const isToday = date === today;
  const fullDate = capitalize(formatLongDate(date));
  const [weekday, calendarDate] = fullDate.split(', ');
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
  }, [data, retorno, setSelectedDate]);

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
          <Text style={styles.dateText}>{calendarDate}</Text>
          <Text style={styles.dateHint}>
            {weekday} · <Text style={!isToday && styles.dateHintAction}>{isToday ? 'Hoje' : 'Voltar a hoje'}</Text>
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
          ? <CurrentCalendarCard result={queryCurrentCalendar(date)} office={day !== null} styles={styles} />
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
            <HoursProgress count={countPrayed(prayedMask)} styles={styles} />
            <View style={styles.hourGrid}>
              {rows.map((row) => (
                <View key={row[0]} style={styles.hourRow}>
                  {row.map((hour) => (
                    <HourCard
                      key={hour}
                      hour={hour}
                      sub={hour === 6 && day.vespers.kind === 'first'
                        ? `I Vésperas: ${titleOf(day.vespers)}`
                        : HOUR_INFO[hour].sub}
                      active={hour === currentHour}
                      done={isPrayed(prayedMask, hour)}
                      inline={columns === 1}
                      showIcon={showIcon}
                      onPress={() => openHour(hour)}
                      styles={styles}
                      colors={colors}
                    />
                  ))}
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      {day && (
        <View testID="brisa-hours-tools" style={styles.readingTools}>
          <View style={styles.languageBar}><LanguagePicker compact /></View>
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
      )}
    </SafeAreaView>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type HoursStyles = ReturnType<typeof makeStyles>;

/** Cartão de uma Hora: em duas colunas o texto fica sob o ícone, com a largura toda; em uma, ao lado. */
function HourCard({ hour, sub, active, done, inline, showIcon, onPress, styles, colors }: {
  hour: HourIndex; sub: string; active: boolean; done: boolean; inline: boolean; showIcon: boolean;
  onPress: () => void; styles: HoursStyles; colors: ReturnType<typeof useBrisaColors>;
}) {
  const name = HOUR_NAMES_PT[hour];
  const icon = showIcon && (
    <View style={[styles.hourIcon, active && styles.hourIconActive]}>
      <MaterialCommunityIcons name={HOUR_INFO[hour].icon} size={22} color={colors.accent} />
    </View>
  );
  const pill = active && <Text style={styles.nowPill}>Agora</Text>;
  const mark = done
    ? <Feather name="check-circle" size={HOURS_GRID.chevronSize} color={colors.success} />
    : <Feather name="chevron-right" size={HOURS_GRID.chevronSize} color={colors.textMuted} />;
  const title = <Text testID="brisa-hour-name" numberOfLines={1} style={styles.hourTitle}>{name}</Text>;
  const caption = <Text testID="brisa-hour-sub" style={styles.hourSub}>{sub}</Text>;
  return (
    <TouchableOpacity
      style={[styles.hourCard, inline && styles.hourCardInline, active && styles.hourCardActive]}
      onPress={onPress}
      activeOpacity={0.78}
      accessibilityRole="button"
      accessibilityLabel={name + '. ' + sub + (active ? '. Agora' : '') + (done ? '. Rezada' : '')}
    >
      {inline ? (
        <>
          {icon}
          <View style={styles.hourText}>
            <View style={styles.hourTitleRow}>{title}{pill}</View>
            {caption}
          </View>
          {mark}
        </>
      ) : (
        <>
          <View style={styles.hourTop}>
            {icon}
            <View style={styles.hourMarks}>{pill}{mark}</View>
          </View>
          <View>{title}{caption}</View>
        </>
      )}
    </TouchableOpacity>
  );
}

/** Nome do calendário e, na mesma linha, a edição do Ofício. */
function CalendarLabels({ label, office, styles }: { label: string; office: boolean; styles: HoursStyles }) {
  return (
    <View style={styles.calendarLabels}>
      <Text style={styles.calendarLabel}>{label}</Text>
      {office && <Text style={styles.officeLabel}>Ofício: edição de 1962</Text>}
    </View>
  );
}

function LegacyCalendarCard({ day, styles }: { day: Day; styles: HoursStyles }) {
  const comms = day.commemorations;
  return (
    <View style={styles.dayCard}>
      <CalendarLabels label="Calendário Romano de 1962" office styles={styles} />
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

function CurrentCelebrationDetails({ celebration, styles, principal = false, season }: {
  celebration: CurrentCelebration; styles: HoursStyles; principal?: boolean; season?: string;
}) {
  const title = labelField(celebration.title, (name) => name, 'Celebração não confirmada');
  const rank = labelField(celebration.rank, (value) => rankNames[value], 'Grau não confirmado');
  const colors = labelField(celebration.colors, (values) => values.map((color) => currentColorStyles[color].label).join(' ou '), 'Cor não confirmada');
  return (
    <>
      {title && <Text accessibilityRole={principal ? 'header' : undefined} style={principal ? styles.dayTitle : styles.commText}>{title}</Text>}
      {(rank || colors || season) && (
        <View style={styles.dayMeta}>
          {celebration.colors.value?.map((color) => (
            <View key={color} style={[styles.colorDot, { backgroundColor: currentColorStyles[color].swatch }]} />
          ))}
          <Text style={styles.dayMetaText}>{[colors, rank, season].filter(Boolean).join(' · ')}</Text>
        </View>
      )}
    </>
  );
}

function CurrentCalendarCard({ result, office, styles }: { result: CurrentCalendarResult; office: boolean; styles: HoursStyles }) {
  const day = result.kind === 'ok' ? result.day : null;
  const message = result.kind === 'fora_da_cobertura' || result.kind === 'data_invalida'
    ? 'Calendário atual do Brasil indisponível para esta data.'
    : 'Calendário atual do Brasil ainda não disponível nesta versão.';
  return (
    <View style={styles.dayCard}>
      <CalendarLabels label="Romano atual (Brasil)" office={office} styles={styles} />
      {day ? (
        <>
          <CurrentCelebrationDetails celebration={day.principal} principal season={seasonLabel(day)} styles={styles} />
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

function seasonLabel(day: CurrentCalendarDay): string {
  const season = labelField(day.season, (value) => currentSeasonNames[value], 'Tempo litúrgico não confirmado');
  const week = labelField(day.seasonWeek, (value) => value + 'ª semana', 'Semana não confirmada');
  return [season, week].filter(Boolean).join(' · ');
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

const makeStyles = (colors: ReturnType<typeof useBrisaColors>, paper: boolean, textScale: number) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  readingTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    width: '100%',
    maxWidth: HOURS_GRID.maxWidth,
    alignSelf: 'center',
    paddingLeft: HOURS_GRID.gutter,
    paddingRight: 4,
    paddingVertical: 4,
  },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    paddingHorizontal: 4,
  },
  dateArrow: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  dateCenter: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 3, paddingHorizontal: 4 },
  dateText: { color: colors.textPrimary, fontSize: 17, fontFamily: typography.semibold, textAlign: 'center' },
  languageBar: { flex: 1, minWidth: 0 },
  dateHint: { color: colors.textSecondary, fontSize: theme.fontSize.sm, fontFamily: typography.interface, textAlign: 'center' },
  dateHintAction: { color: colors.accent, fontFamily: typography.bold },
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: HOURS_GRID.maxWidth,
    alignSelf: 'center',
    gap: HOURS_GRID.gap,
    paddingHorizontal: HOURS_GRID.gutter,
    paddingTop: 2,
    paddingBottom: 4,
  },
  center: { alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.xxl },
  muted: { color: colors.textMuted, fontSize: theme.fontSize.sm },
  dayCard: {
    backgroundColor: colors.cardSoft,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.purpleSoft,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 3,
  },
  calendarLabels: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', columnGap: 10 },
  calendarLabel: { color: colors.purpleSoft, fontFamily: typography.reading, fontSize: 13 },
  officeLabel: { color: colors.textSecondary, fontFamily: typography.semibold, fontSize: 12 },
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
    fontSize: 17,
    fontFamily: typography.bold,
  },
  dayLatin: { color: colors.textMuted, fontSize: theme.fontSize.sm, fontStyle: 'italic' },
  comms: { gap: 2 },
  commText: { color: colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 19 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.cardSoft, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: colors.success },
  progressText: { color: colors.textSecondary, fontSize: theme.fontSize.xs, fontWeight: '700' },
  hourGrid: { flexGrow: 1, gap: HOURS_GRID.gap },
  hourRow: { flexGrow: 1, flexDirection: 'row', gap: HOURS_GRID.gap },
  hourCard: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: HOURS_GRID.border,
    borderColor: colors.cardBorder,
    padding: HOURS_GRID.padding,
  },
  hourCardInline: { flexDirection: 'row', alignItems: 'center', gap: HOURS_GRID.inlineGap },
  hourCardActive: { borderColor: colors.purpleSoft, backgroundColor: paper ? colors.cardSoft : '#40324D' },
  hourTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  hourMarks: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  hourIcon: {
    width: HOURS_GRID.iconSize,
    height: HOURS_GRID.iconSize,
    borderRadius: 14,
    backgroundColor: 'rgba(231,200,145,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(231,200,145,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hourIconActive: { backgroundColor: 'rgba(231,200,145,0.2)' },
  hourText: { flex: 1, minWidth: 0 },
  hourTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  hourTitle: {
    color: colors.textPrimary,
    fontSize: HOURS_GRID.nameSize * textScale,
    lineHeight: 23 * textScale,
    fontFamily: typography.bold,
  },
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
  hourSub: {
    color: colors.textSecondary,
    fontSize: HOURS_GRID.subSize * textScale,
    lineHeight: 18 * textScale,
    fontFamily: typography.interface,
  },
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
