import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../src/constants/theme';
import { HOUR_NAMES_PT, type Day, type HourIndex } from '../../src/breviario';
import { useBreviarioDay } from '../../src/breviario/ui/hooks';
import { countPrayed, isPrayed, usePrayedHours } from '../../src/breviario/ui/progress';
import { useBreviarioPrefs } from '../../src/breviario/ui/prefs';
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
  titleOf,
} from '../../src/breviario/ui/format';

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
  const [today, setToday] = useState(localTodayISO());
  const todayRef = useRef(today);
  const [date, setDate] = useState(today);
  const [retry, setRetry] = useState(0);
  const [now, setNow] = useState(new Date());
  const result = useBreviarioDay(date, retry);
  const [prayedMask] = usePrayedHours(date);
  const [prefs] = useBreviarioPrefs();

  // ao voltar para a aba, atualiza "hoje" (o app pode ter ficado aberto de um dia para o outro)
  useFocusEffect(
    useCallback(() => {
      const t = localTodayISO();
      setNow(new Date());
      if (t !== todayRef.current) {
        const prev = todayRef.current;
        todayRef.current = t;
        setToday(t);
        setDate((d) => (d === prev ? t : d));
      }
    }, []),
  );

  const isToday = date === today;
  // o convite ao guia aparece até a pessoa ligar o modo de aprendizado ou marcar a primeira hora de hoje
  const firstVisit = !prefs.learn && prayedMask === 0 && isToday;
  const currentHour = isToday ? hourForClock(now) : null;

  const openHour = (hour: HourIndex) =>
    router.push({ pathname: '/breviario/hora', params: { data: date, hora: String(hour) } });

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Breviário</Text>
          <Text style={styles.headerSub}>Ofício Divino · Breviário Romano de 1962</Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push('/breviario/guia')}
          style={styles.iconButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Como rezar o Breviário"
        >
          <Feather name="compass" size={20} color={theme.colors.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => router.push('/breviario/creditos')}
          style={styles.iconButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Sobre os textos e créditos"
        >
          <Feather name="info" size={20} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      </View>

      <View style={styles.dateBar}>
        <TouchableOpacity
          onPress={() => setDate((d) => addDays(d, -1))}
          style={styles.dateArrow}
          accessibilityLabel="Dia anterior"
        >
          <Feather name="chevron-left" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.dateCenter}
          onPress={() => setDate(today)}
          disabled={isToday}
          accessibilityLabel={isToday ? 'Hoje' : 'Voltar para hoje'}
        >
          <Text style={styles.dateText} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8}>
            {capitalize(formatLongDate(date))}
          </Text>
          <Text style={[styles.dateHint, !isToday && styles.dateHintAction]}>
            {isToday ? 'Hoje' : 'Toque para voltar a hoje'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setDate((d) => addDays(d, 1))}
          style={styles.dateArrow}
          accessibilityLabel="Próximo dia"
        >
          <Feather name="chevron-right" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <View style={styles.languageBar}>
        <LanguagePicker showLabel />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {result.state === 'loading' && (
          <View style={styles.center}>
            <ActivityIndicator color={theme.colors.accent} />
            <Text style={styles.muted}>Abrindo o Breviário…</Text>
          </View>
        )}

        {result.state === 'unavailable' && (
          <Notice icon="smartphone" title="Disponível no celular" text={result.message} />
        )}

        {result.state === 'error' && (
          <Notice icon="alert-circle" title="Algo deu errado" text={result.message}>
            <TouchableOpacity style={styles.retryButton} onPress={() => setRetry((n) => n + 1)}>
              <Text style={styles.retryText}>Tentar novamente</Text>
            </TouchableOpacity>
          </Notice>
        )}

        {result.state === 'out-of-range' && (
          <Notice
            icon="calendar"
            title="Data fora do período"
            text={`O Breviário deste app cobre de ${formatNumericDate(result.info.rangeStart)} a ${formatNumericDate(result.info.rangeEnd)}.`}
          >
            <TouchableOpacity style={styles.retryButton} onPress={() => setDate(today)}>
              <Text style={styles.retryText}>Voltar para hoje</Text>
            </TouchableOpacity>
          </Notice>
        )}

        {result.state === 'ready' && (
          <>
            <DayCard day={result.data.day} prayedCount={countPrayed(prayedMask)} />
            {firstVisit && (
              <TouchableOpacity style={styles.learnCard} onPress={() => router.push('/breviario/guia')} activeOpacity={0.8}>
                <Feather name="compass" size={20} color="#8FB3D9" />
                <View style={styles.learnText}>
                  <Text style={styles.learnTitle}>Primeira vez no Breviário?</Text>
                  <Text style={styles.learnSub}>Veja como o Ofício é organizado e ligue o modo de aprendizado.</Text>
                </View>
                <Feather name="chevron-right" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            )}
            <Text style={styles.sectionTitle}>Horas do Ofício</Text>
            {HOUR_NAMES_PT.map((name, i) => {
              const hour = i as HourIndex;
              const active = hour === currentHour;
              const done = isPrayed(prayedMask, hour);
              const sub =
                hour === 6 && result.data.day.vespers.kind === 'first'
                  ? `I Vésperas: ${titleOf(result.data.day.vespers)}`
                  : HOUR_INFO[i].sub;
              return (
                <TouchableOpacity
                  key={name}
                  style={[styles.hourCard, active && styles.hourCardActive]}
                  onPress={() => openHour(hour)}
                  activeOpacity={0.78}
                  accessibilityLabel={`${name}. ${sub}${done ? '. Rezada' : ''}`}
                >
                  <View style={[styles.hourIcon, active && styles.hourIconActive]}>
                    <MaterialCommunityIcons name={HOUR_INFO[i].icon} size={22} color={theme.colors.accent} />
                  </View>
                  <View style={styles.hourText}>
                    <View style={styles.hourTitleRow}>
                      <Text style={styles.hourTitle}>{name}</Text>
                      {active && <Text style={styles.nowPill}>agora</Text>}
                    </View>
                    <Text style={styles.hourSub} numberOfLines={2}>
                      {sub}
                    </Text>
                  </View>
                  {done ? (
                    <Feather name="check-circle" size={20} color={theme.colors.success} />
                  ) : (
                    <Feather name="chevron-right" size={20} color={theme.colors.textMuted} />
                  )}
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity style={styles.footerLink} onPress={() => router.push('/breviario/creditos')}>
              <Feather name="book-open" size={15} color={theme.colors.textMuted} />
              <Text style={styles.footerText}>
                Tradução portuguesa em revisão · Textos e créditos
              </Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function DayCard({ day, prayedCount }: { day: Day; prayedCount: number }) {
  const comms = day.commemorations;
  return (
    <View style={styles.dayCard}>
      <View style={styles.dayMeta}>
        <View style={[styles.colorDot, { backgroundColor: COLOR_SWATCH[day.color] }]} />
        <Text style={styles.dayMetaText}>
          {COLOR_NAMES[day.color]} · {formatRank(day.rankLa)} · {SEASON_SHORT[day.season]}
        </Text>
      </View>
      <Text style={styles.dayTitle}>{titleOf(day)}</Text>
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
      {prayedCount > 0 && (
        <View style={styles.progressRow}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${(100 * prayedCount) / 8}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {prayedCount === 8 ? 'Todas as horas rezadas' : `${prayedCount} de 8 horas rezadas`}
          </Text>
        </View>
      )}
    </View>
  );
}

function Notice({
  icon,
  title,
  text,
  children,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <View style={styles.notice}>
      <Feather name={icon} size={26} color={theme.colors.accent} />
      <Text style={styles.noticeTitle}>{title}</Text>
      <Text style={styles.noticeText}>{text}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
  },
  headerText: { flex: 1 },
  headerTitle: { fontSize: theme.fontSize.xl, color: theme.colors.textPrimary, fontWeight: '800' },
  headerSub: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: 2, lineHeight: 18 },
  iconButton: { padding: theme.spacing.xs },
  dateBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: theme.spacing.md,
    marginTop: theme.spacing.xs,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
  },
  dateArrow: { paddingHorizontal: 10, paddingVertical: 14 },
  dateCenter: { flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 8 },
  dateText: { color: theme.colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '700', textAlign: 'center' },
  languageBar: { marginHorizontal: theme.spacing.md, marginTop: theme.spacing.sm },
  dateHint: { color: theme.colors.textMuted, fontSize: theme.fontSize.xs, marginTop: 2 },
  dateHintAction: { color: theme.colors.accent, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { padding: theme.spacing.md, paddingBottom: 110 },
  center: { alignItems: 'center', gap: theme.spacing.sm, paddingVertical: theme.spacing.xxl },
  muted: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm },
  dayCard: {
    backgroundColor: theme.colors.cardElevated,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: theme.spacing.md,
  },
  dayMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  dayMetaText: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, flexShrink: 1 },
  dayTitle: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.lg,
    fontWeight: '800',
    marginTop: theme.spacing.sm,
    lineHeight: 26,
  },
  dayLatin: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm, fontStyle: 'italic', marginTop: 4 },
  comms: { marginTop: theme.spacing.sm, gap: 2 },
  commText: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 19 },
  progressRow: { marginTop: theme.spacing.md, gap: 6 },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: theme.colors.cardSoft, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: theme.colors.success },
  progressText: { color: theme.colors.textSecondary, fontSize: theme.fontSize.xs, fontWeight: '700' },
  learnCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
    padding: 12,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(143,179,217,0.3)',
    backgroundColor: 'rgba(143,179,217,0.08)',
  },
  learnText: { flex: 1 },
  learnTitle: { color: theme.colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800' },
  learnSub: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 18, marginTop: 2 },
  sectionTitle: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
  },
  hourCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 12,
    marginBottom: theme.spacing.sm,
  },
  hourCardActive: { borderColor: theme.colors.accentDark, backgroundColor: theme.colors.cardElevated },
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
  hourTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  hourTitle: { color: theme.colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800' },
  nowPill: {
    color: theme.colors.background,
    backgroundColor: theme.colors.accent,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  hourSub: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, marginTop: 2, lineHeight: 18 },
  footerLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: theme.spacing.md,
    marginTop: theme.spacing.sm,
  },
  footerText: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm },
  notice: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: theme.spacing.lg,
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  noticeTitle: { color: theme.colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800' },
  noticeText: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 20, textAlign: 'center' },
  retryButton: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
    marginTop: theme.spacing.sm,
  },
  retryText: { color: theme.colors.background, fontWeight: '800', fontSize: theme.fontSize.sm },
});
