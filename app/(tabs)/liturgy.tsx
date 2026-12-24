import { useCallback, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Header } from '../../src/components/Header';
import { ReadingText } from '../../src/components/ReadingText';
import { typography } from '../../src/constants/typography';
import { addDays, COLOR_NAMES, COLOR_SWATCH, formatLongDate, localTodayISO } from '../../src/breviario/ui/format';
import { queryDay, type Catalog, type DayQuery, type ResolvedDay, type ResolvedReading } from '../../src/liturgy/catalog';
import data from '../../src/liturgy/data.json';
import { useBrisaColors, useBrisaTokens } from '../../src/services/brisaPreferences';

const catalog = data as unknown as Catalog;
const colorNames = { ...COLOR_NAMES, gold: 'Dourado' };
const colorSwatches = { ...COLOR_SWATCH, gold: '#DDB66F' };

export default function LiturgyScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  const [date, setDate] = useState(localTodayISO);
  const fullDate = formatLongDate(date);
  const capDate = fullDate.replace(/^./, (first) => first.toUpperCase());
  const [weekday, calendarDate] = capDate.split(', ');
  const isToday = date === localTodayISO();
  const query = useMemo(() => queryDay(catalog, date), [date]);

  useFocusEffect(useCallback(() => {
    let shownToday = localTodayISO();
    setDate(shownToday);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      const today = localTodayISO();
      if (today === shownToday) return;
      const previous = shownToday;
      shownToday = today;
      setDate((current) => current === previous ? today : current);
    });
    return () => subscription.remove();
  }, []));

  const shiftDate = (offset: number) => {
    setDate((previous) => {
      const next = addDays(previous, offset);
      return /^[1-9][0-9]{3}-/.test(next) ? next : previous;
    });
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <BrisaScreen>
      <Header title="Liturgia Diária" onBack={goBack} />
      <ScrollView testID="brisa-liturgy-body" key={date} style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Data integrada sem faixa separada */}
        <View style={styles.dateRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dia anterior"
            onPress={() => shiftDate(-1)}
            style={({ pressed }) => [styles.arrow, { backgroundColor: colors.card, borderColor: colors.cardBorder }, pressed && styles.pressed]}
          >
            <Feather name="chevron-left" color={colors.accent} size={18} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isToday ? fullDate + '. Hoje' : 'Voltar para hoje. ' + fullDate}
            disabled={isToday}
            onPress={() => setDate(localTodayISO())}
            style={styles.date}
          >
            <Text style={[styles.dateLabel, { color: colors.textPrimary }]}>{calendarDate ?? capDate}</Text>
            <Text style={[styles.dateSub, { color: colors.textSecondary }]}>
              {weekday} · <Text style={{ color: colors.accent, fontFamily: typography.semibold }}>{isToday ? 'Hoje' : 'Voltar a hoje'}</Text>
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Próximo dia"
            onPress={() => shiftDate(1)}
            style={({ pressed }) => [styles.arrow, { backgroundColor: colors.card, borderColor: colors.cardBorder }, pressed && styles.pressed]}
          >
            <Feather name="chevron-right" color={colors.accent} size={18} />
          </Pressable>
        </View>

        {query.status === 'dia' ? <DayReadings day={query.day} /> : <Unavailable query={query} />}
      </ScrollView>
    </BrisaScreen>
  );
}

const shortDate = (date: string) => date.split('-').reverse().join('/');

function Unavailable({ query }: { query: Exclude<DayQuery, { status: 'dia' }> }) {
  const colors = useBrisaColors();
  return (
    <View style={[styles.readingCard, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
      <Text accessibilityRole="header" style={[styles.readingTitle, { color: colors.textPrimary }]}>Leituras indisponíveis</Text>
      <Text accessibilityLiveRegion="polite" style={[styles.meta, { color: colors.textSecondary }]}>
        {query.status === 'sem_referencias'
          ? 'As referências desta data ainda não foram conferidas.'
          : 'As leituras desta data ainda não estão no acervo offline.'}
      </Text>
      {query.status === 'fora_da_cobertura' && (
        <Text style={[styles.meta, { color: colors.textSecondary }]}>
          {'Período do acervo: ' + shortDate(query.coverage.from) + ' a ' + shortDate(query.coverage.to) + '.'}
        </Text>
      )}
    </View>
  );
}

const notices = {
  referencias: 'Só as referências nesta data. O texto das leituras ainda não está disponível.',
  parcial: 'Leituras incompletas nesta data. Algumas mostram só a referência.',
  completa: null,
};

function DayReadings({ day }: { day: ResolvedDay }) {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const [selectedFormId, selectForm] = useState(day.forms[0].id);
  const form = day.forms.find(({ id }) => id === selectedFormId) ?? day.forms[0];
  const sources = [...new Map(form.readings.flatMap(({ source }) => (source ? [[source.id, source] as const] : []))).values()];
  const notice = notices[form.completeness];

  return (
    <>
      <LinearGradient
        colors={[...tokens.heroGradient]}
        start={{ x: 0, y: 0.1 }}
        end={{ x: 1, y: 0.95 }}
        style={[styles.dayCard, { borderColor: tokens.heroBorder }]}
      >
        <View style={styles.dayTopRow}>
          <View style={[styles.heroPill, { backgroundColor: tokens.heroPillBg }]}>
            <Text style={[styles.heroPillText, { color: tokens.heroPillText }]}>Calendário Romano atual</Text>
          </View>
          {day.forms.length === 1 && (
            <Text style={[styles.formHint, { color: tokens.heroSub }]}>{form.name}</Text>
          )}
        </View>
        <Text accessibilityRole="header" style={[styles.dayTitle, { color: tokens.heroTitle }]}>{day.title}</Text>
        <View style={styles.metaRow}>
          {day.color && <View style={[styles.swatch, { backgroundColor: colorSwatches[day.color] }]} />}
          <Text style={[styles.meta, { color: tokens.heroSub }]}>
            {[day.color && colorNames[day.color], day.rank, day.season].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </LinearGradient>

      {day.forms.length > 1 && (
        <View style={styles.forms}>
          {day.forms.map((option) => {
            const selected = form.id === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => selectForm(option.id)}
                style={[styles.form, {
                  borderColor: selected ? tokens.goldBorder : colors.cardBorder,
                  backgroundColor: selected ? colors.purple : colors.card,
                }]}
              >
                <Text style={[styles.formLabel, { color: selected ? tokens.heroTitle : colors.textPrimary }]}>
                  {option.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}

      {sources.length === 1 && <Text style={[styles.credit, { color: colors.textSecondary }]}>{sources[0].edition}</Text>}
      {notice && <Text accessibilityLiveRegion="polite" style={[styles.credit, { color: colors.textSecondary }]}>{notice}</Text>}

      <View style={styles.readings}>
        {form.readings.map((reading, index) => {
          const isGospel = reading.kind === 'gospel';
          const content = (
            <>
              <Text accessibilityRole="header" style={[styles.readingTag, { color: colors.accent }]}>
                {reading.title.toUpperCase()}
              </Text>
              <Text style={[styles.reference, { color: colors.purpleSoft }]}>{reading.reference}</Text>
              {reading.response && (
                <Text style={[styles.reference, { color: colors.purpleSoft }]}>
                  {/^R\.?\s/i.test(reading.response) ? reading.response : 'Resposta: ' + reading.response}
                </Text>
              )}
              {reading.paragraphs?.map((paragraph, paragraphIndex) => (
                <ReadingText key={paragraphIndex} prayer verses={reading.kind === 'psalm'} style={styles.paragraph}>
                  {paragraph}
                </ReadingText>
              ))}
              {!reading.paragraphs && form.completeness === 'parcial' && (
                <Text style={[styles.meta, { color: colors.textSecondary }]}>Texto ainda não disponível.</Text>
              )}
              {reading.evidence?.map(({ credit }) => (
                <Text key={credit} style={[styles.footer, { color: colors.textSecondary }]}>{credit}</Text>
              ))}
              {reading.relatedReferences?.map((variant) => <ReadingVariant key={variant.reference} variant={variant} />)}
              {sources.length > 1 && reading.source && (
                <Text style={[styles.footer, { color: colors.textSecondary }]}>{reading.source.edition}</Text>
              )}
            </>
          );

          if (isGospel) {
            return (
              <LinearGradient
                key={index}
                colors={[...tokens.purpleCardGradient]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.readingCard, { borderColor: tokens.goldBorder }]}
              >
                {content}
              </LinearGradient>
            );
          }

          return (
            <View
              key={index}
              style={[styles.readingCard, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
            >
              {content}
            </View>
          );
        })}

        {sources.length > 0 && (
          <Text style={[styles.footer, { color: colors.textMuted }]}>
            {sources.map(({ credit }) => credit).join('\n')}
          </Text>
        )}
      </View>
    </>
  );
}

function ReadingVariant({ variant }: { variant: NonNullable<ResolvedReading['relatedReferences']>[number] }) {
  const colors = useBrisaColors();
  const [expanded, setExpanded] = useState(false);
  const label = variant.label + ' · ' + variant.reference;
  const continuation = variant.label === 'Continuação';
  if (!variant.text) return <Text style={[styles.reference, { color: colors.purpleSoft }]}>{label}</Text>;
  return (
    <View style={styles.variant}>
      {variant.condition && <Text style={[styles.meta, { color: colors.textSecondary }]}>{variant.condition}</Text>}
      {continuation ? (
        <Text style={[styles.reference, { color: colors.purpleSoft }]}>{label}</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ expanded }}
          aria-expanded={expanded}
          onPress={() => setExpanded((open) => !open)}
          style={styles.variantToggle}
        >
          <Text style={[styles.reference, { color: colors.accent }]}>{label}</Text>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.accent} />
        </Pressable>
      )}
      {(continuation || expanded) && variant.text.paragraphs?.map((paragraph, index) => (
        <ReadingText key={index} prayer style={styles.paragraph}>{paragraph}</ReadingText>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 14,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  arrow: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  date: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 4 },
  dateLabel: { fontSize: 15.5, fontFamily: typography.bold, textAlign: 'center' },
  dateSub: { fontSize: 12.5, fontFamily: typography.interface, textAlign: 'center', marginTop: 1 },
  dayCard: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 8 },
  dayTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  heroPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  heroPillText: { fontSize: 11.5, fontFamily: typography.semibold },
  formHint: { fontSize: 12, fontFamily: typography.interface },
  dayTitle: { fontSize: 19, fontFamily: typography.bold, lineHeight: 24 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  swatch: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  meta: { fontSize: 13, fontFamily: typography.interface, flexShrink: 1 },
  forms: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  form: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, borderWidth: 1 },
  formLabel: { fontSize: 13.5, fontFamily: typography.semibold },
  credit: { fontSize: 12, fontFamily: typography.interface, paddingHorizontal: 2 },
  readings: { gap: 12 },
  readingCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 8 },
  readingTag: { fontSize: 12, fontFamily: typography.bold, letterSpacing: 0.7 },
  readingTitle: { fontSize: 18, fontFamily: typography.bold },
  reference: { fontSize: 13.5, fontFamily: typography.semibold },
  paragraph: { marginTop: 2 },
  footer: { fontSize: 12, fontFamily: typography.interface, lineHeight: 18, paddingHorizontal: 2 },
  variant: { gap: 6, marginTop: 6 },
  variantToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  pressed: { opacity: 0.74 },
});
