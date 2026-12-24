import React, { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Header } from '../../src/components/Header';
import { theme } from '../../src/constants/theme';
import { typography } from '../../src/constants/typography';
import { useBrisaColors, useBrisaPreferences, useBrisaTokens } from '../../src/services/brisaPreferences';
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

const HOUR_ROWS: HourIndex[][] = [[0, 1], [2, 3], [4, 5], [6, 7]];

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
  const tokens = useBrisaTokens();
  const [{ fontScale: textScale }] = useBreviarioPrefs();
  const styles = useMemo(() => makeStyles(colors, tokens, textScale), [colors, tokens, textScale]);
  const { columns } = hoursGrid(width, textScale * fontScale);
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
  const prayedCount = countPrayed(prayedMask);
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

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <BrisaScreen>
      <Header title="Breviário" onBack={goBack} />

      <ScrollView testID="brisa-hours-body" style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Data integrada sem faixa separada */}
        <View style={styles.dateInline}>
          <Pressable
            onPress={() => shiftDate(-1)}
            accessibilityRole="button"
            accessibilityLabel="Dia anterior"
            style={({ pressed }) => [styles.dateArrow, pressed && styles.pressed]}
          >
            <Feather name="chevron-left" size={18} color={colors.accent} />
          </Pressable>
          <Pressable
            style={styles.dateCenter}
            onPress={backToToday}
            disabled={isToday}
            accessibilityRole="button"
            accessibilityLabel={isToday ? fullDate + '. Hoje' : 'Voltar para hoje. ' + fullDate}
          >
            <Text style={styles.dateText}>{calendarDate ?? fullDate}</Text>
            <Text style={styles.dateHint}>
              {weekday} · <Text style={styles.dateHintAccent}>{isToday ? 'Hoje' : 'Voltar a hoje'}</Text>
            </Text>
          </Pressable>
          <Pressable
            onPress={() => shiftDate(1)}
            accessibilityRole="button"
            accessibilityLabel="Próximo dia"
            style={({ pressed }) => [styles.dateArrow, pressed && styles.pressed]}
          >
            <Feather name="chevron-right" size={18} color={colors.accent} />
          </Pressable>
        </View>

        {preferencesReady && (preferences.calendar === 'current'
          ? <CurrentCalendarCard result={queryCurrentCalendar(date)} office={day !== null} styles={styles} tokens={tokens} />
          : day && <LegacyCalendarCard day={day} styles={styles} tokens={tokens} />)}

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
          <View style={styles.hoursSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>HORAS DO DIA</Text>
              {prayedCount > 0 && (
                <Text style={styles.sectionMeta}>
                  {prayedCount === 8 ? 'Todas rezadas' : `${prayedCount} de 8 rezadas`}
                </Text>
              )}
            </View>

            {/* Cartões limpos: SOMENTE o nome da Hora (sem ícone e sem descrição) */}
            <View style={styles.hourGrid}>
              {rows.map((row) => (
                <View key={row[0]} style={styles.hourRow}>
                  {row.map((hour) => (
                    <CleanHourCard
                      key={hour}
                      hour={hour}
                      active={hour === currentHour}
                      done={isPrayed(prayedMask, hour)}
                      onPress={() => openHour(hour)}
                      styles={styles}
                      colors={colors}
                      tokens={tokens}
                    />
                  ))}
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>

      {day && (
        <View testID="brisa-hours-tools" style={styles.readingTools}>
          <View style={styles.languageBar}><LanguagePicker compact /></View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Como rezar o Breviário"
            style={({ pressed }) => [styles.toolCircle, pressed && styles.pressed]}
            onPress={() => router.push('/breviario/guia')}
          >
            <Feather name="compass" size={19} color={colors.accent} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sobre os textos e créditos"
            style={({ pressed }) => [styles.toolCircle, pressed && styles.pressed]}
            onPress={() => router.push('/breviario/creditos')}
          >
            <Feather name="info" size={19} color={colors.accent} />
          </Pressable>
        </View>
      )}
    </BrisaScreen>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

type HoursStyles = ReturnType<typeof makeStyles>;

function CleanHourCard({ hour, active, done, onPress, styles, colors, tokens }: {
  hour: HourIndex;
  active: boolean;
  done: boolean;
  onPress: () => void;
  styles: HoursStyles;
  colors: ReturnType<typeof useBrisaColors>;
  tokens: ReturnType<typeof useBrisaTokens>;
}) {
  const name = HOUR_NAMES_PT[hour];
  const badges = (active || done) && (
    <View pointerEvents="none" style={styles.hourCorner}>
      {active && (
        <View style={[styles.nowPill, { backgroundColor: tokens.heroPillBg }]}>
          <Text style={[styles.nowPillText, { color: tokens.heroPillText }]}>Agora</Text>
        </View>
      )}
      {done && <Feather name="check-circle" size={16} color={colors.success} />}
    </View>
  );

  const label = (
    <Text
      testID="brisa-hour-name"
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.85}
      style={[styles.hourTitle, active && { color: tokens.heroTitle }]}
    >
      {name}
    </Text>
  );

  if (active) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={name + '. Agora' + (done ? '. Rezada' : '')}
        style={({ pressed }) => [styles.hourCardWrap, { borderColor: tokens.heroBorder }, pressed && styles.pressed]}
      >
        <LinearGradient
          colors={[...tokens.heroGradient]}
          start={{ x: 0, y: 0.1 }}
          end={{ x: 1, y: 0.9 }}
          style={styles.hourCardGradient}
        >
          {badges}
          {label}
        </LinearGradient>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={name + (done ? '. Rezada' : '')}
      style={({ pressed }) => [styles.hourCard, pressed && styles.pressed]}
    >
      {badges}
      {label}
    </Pressable>
  );
}

function CalendarLabels({ label, office, styles, tokens }: {
  label: string; office: boolean; styles: HoursStyles; tokens: ReturnType<typeof useBrisaTokens>;
}) {
  return (
    <View style={styles.calendarLabels}>
      <View style={[styles.heroPill, { backgroundColor: tokens.heroPillBg }]}>
        <Text style={[styles.heroPillText, { color: tokens.heroPillText }]}>{label}</Text>
      </View>
      {office && <Text style={[styles.officeLabel, { color: tokens.heroSub }]}>Ofício de 1962</Text>}
    </View>
  );
}

function LegacyCalendarCard({ day, styles, tokens }: {
  day: Day; styles: HoursStyles; tokens: ReturnType<typeof useBrisaTokens>;
}) {
  const comms = day.commemorations;
  return (
    <LinearGradient
      colors={[...tokens.heroGradient]}
      start={{ x: 0, y: 0.1 }}
      end={{ x: 1, y: 0.95 }}
      style={[styles.dayCard, { borderColor: tokens.heroBorder }]}
    >
      <CalendarLabels label="Romano de 1962" office styles={styles} tokens={tokens} />
      <Text accessibilityRole="header" style={[styles.dayTitle, { color: tokens.heroTitle }]}>{titleOf(day)}</Text>
      <View style={styles.dayMeta}>
        <View style={[styles.colorDot, { backgroundColor: COLOR_SWATCH[day.color] }]} />
        <Text style={[styles.dayMetaText, { color: tokens.heroSub }]}>
          {COLOR_NAMES[day.color]} · {formatRank(day.rankLa)} · {SEASON_SHORT[day.season]}
        </Text>
      </View>
      {day.titlePt && day.titlePt !== day.titleLa ? (
        <Text style={[styles.dayLatin, { color: tokens.heroSub }]}>{day.titleLa}</Text>
      ) : null}
      {comms.length > 0 && (
        <View style={styles.comms}>
          {comms.map((c, i) => (
            <Text key={i} style={[styles.commText, { color: tokens.heroSub }]}>
              Comemoração: {c.pt ?? c.la}
            </Text>
          ))}
        </View>
      )}
    </LinearGradient>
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

function CurrentCelebrationDetails({ celebration, styles, tokens, principal = false, season }: {
  celebration: CurrentCelebration; styles: HoursStyles; tokens: ReturnType<typeof useBrisaTokens>; principal?: boolean; season?: string;
}) {
  const title = labelField(celebration.title, (name) => name, 'Celebração não confirmada');
  const rank = labelField(celebration.rank, (value) => rankNames[value], 'Grau não confirmado');
  const colorList = labelField(celebration.colors, (values) => values.map((color) => currentColorStyles[color].label).join(' ou '), 'Cor não confirmada');
  return (
    <>
      {title && (
        <Text
          accessibilityRole={principal ? 'header' : undefined}
          style={principal ? [styles.dayTitle, { color: tokens.heroTitle }] : [styles.commText, { color: tokens.heroSub }]}
        >
          {title}
        </Text>
      )}
      {(rank || colorList || season) && (
        <View style={styles.dayMeta}>
          {celebration.colors.value?.map((color) => (
            <View key={color} style={[styles.colorDot, { backgroundColor: currentColorStyles[color].swatch }]} />
          ))}
          <Text style={[styles.dayMetaText, { color: tokens.heroSub }]}>{[colorList, rank, season].filter(Boolean).join(' · ')}</Text>
        </View>
      )}
    </>
  );
}

function CurrentCalendarCard({ result, office, styles, tokens }: {
  result: CurrentCalendarResult; office: boolean; styles: HoursStyles; tokens: ReturnType<typeof useBrisaTokens>;
}) {
  const day = result.kind === 'ok' ? result.day : null;
  const message = result.kind === 'fora_da_cobertura' || result.kind === 'data_invalida'
    ? 'Calendário atual do Brasil indisponível para esta data.'
    : 'Calendário atual do Brasil ainda não disponível nesta versão.';
  return (
    <LinearGradient
      colors={[...tokens.heroGradient]}
      start={{ x: 0, y: 0.1 }}
      end={{ x: 1, y: 0.95 }}
      style={[styles.dayCard, { borderColor: tokens.heroBorder }]}
    >
      <CalendarLabels label="Romano atual (Brasil)" office={office} styles={styles} tokens={tokens} />
      {day ? (
        <>
          <CurrentCelebrationDetails celebration={day.principal} principal season={seasonLabel(day)} styles={styles} tokens={tokens} />
          {day.optional?.map((celebration) => (
            <View key={celebration.id} style={styles.comms}>
              <Text style={[styles.dayMetaText, { color: tokens.heroSub }]}>Celebração facultativa</Text>
              <CurrentCelebrationDetails celebration={celebration} styles={styles} tokens={tokens} />
            </View>
          ))}
        </>
      ) : (
        <>
          <Text accessibilityLiveRegion="polite" style={[styles.dayMetaText, { color: tokens.heroSub }]}>{message}</Text>
          {result.kind === 'fora_da_cobertura' && result.coverage.map(({ from, to }) => (
            <Text key={from} style={[styles.dayMetaText, { color: tokens.heroSub }]}>
              Período disponível de {formatNumericDate(from)} a {formatNumericDate(to)}.
            </Text>
          ))}
        </>
      )}
    </LinearGradient>
  );
}

function seasonLabel(day: CurrentCalendarDay): string {
  const season = labelField(day.season, (value) => currentSeasonNames[value], 'Tempo litúrgico não confirmado');
  const week = labelField(day.seasonWeek, (value) => value + 'ª semana', 'Semana não confirmada');
  return [season, week].filter(Boolean).join(' · ');
}

function Notice({
  styles, iconColor, icon, title, text, children,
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

const makeStyles = (
  colors: ReturnType<typeof useBrisaColors>,
  tokens: ReturnType<typeof useBrisaTokens>,
  textScale: number,
) => StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: HOURS_GRID.maxWidth,
    alignSelf: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 14,
  },
  dateInline: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dateArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateCenter: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 4 },
  dateText: { color: colors.textPrimary, fontSize: 15.5, fontFamily: typography.bold, textAlign: 'center' },
  dateHint: { color: colors.textSecondary, fontSize: 12.5, fontFamily: typography.interface, textAlign: 'center', marginTop: 1 },
  dateHintAccent: { color: colors.accent, fontFamily: typography.semibold },
  dayCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  calendarLabels: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  heroPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  heroPillText: { fontSize: 11.5, fontFamily: typography.semibold },
  officeLabel: { fontFamily: typography.interface, fontSize: 12, opacity: 0.9 },
  dayTitle: { fontSize: 19, fontFamily: typography.bold, lineHeight: 24 },
  dayMeta: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  colorDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  dayMetaText: { fontSize: 13, fontFamily: typography.interface, flexShrink: 1 },
  dayLatin: { fontSize: 13, fontStyle: 'italic', opacity: 0.85 },
  comms: { gap: 2, marginTop: 2 },
  commText: { fontSize: 13, lineHeight: 19 },
  hoursSection: { gap: 10, flexGrow: 1 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 2 },
  sectionTitle: { fontSize: 12, fontFamily: typography.bold, letterSpacing: 0.7, color: colors.purpleSoft },
  sectionMeta: { fontSize: 12, fontFamily: typography.semibold, color: colors.accent },
  hourGrid: { flexGrow: 1, gap: 10 },
  hourRow: { flex: 1, flexDirection: 'row', gap: 10 },
  hourCard: {
    flex: 1,
    minWidth: 0,
    minHeight: 74,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  hourCardWrap: {
    flex: 1,
    minWidth: 0,
    minHeight: 74,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  hourCardGradient: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  hourCorner: {
    position: 'absolute',
    top: 8,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  hourTitle: {
    color: colors.textPrimary,
    fontSize: Math.min(19, 17 * textScale),
    fontFamily: typography.bold,
    textAlign: 'center',
  },
  nowPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  nowPillText: { fontSize: 10.5, fontFamily: typography.semibold },
  readingTools: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: HOURS_GRID.maxWidth,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 10,
  },
  languageBar: { flex: 1, minWidth: 0 },
  toolCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.xxl },
  muted: { color: colors.textMuted, fontSize: theme.fontSize.sm },
  notice: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  noticeTitle: { color: colors.textPrimary, fontSize: theme.fontSize.md, fontFamily: typography.bold },
  noticeText: { color: colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 20, textAlign: 'center' },
  retryButton: {
    backgroundColor: tokens.primaryBtnBg,
    borderRadius: 12,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    marginTop: theme.spacing.sm,
  },
  retryText: { color: tokens.primaryBtnText, fontFamily: typography.bold, fontSize: theme.fontSize.sm },
  pressed: { opacity: 0.74 },
});
