import { useCallback, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ReadingText } from '../../src/components/ReadingText';
import { typography } from '../../src/constants/typography';
import { addDays, COLOR_NAMES, COLOR_SWATCH, formatLongDate, localTodayISO } from '../../src/breviario/ui/format';
import { queryDay, type Catalog, type DayQuery, type ResolvedDay, type ResolvedReading } from '../../src/liturgy/catalog';
import data from '../../src/liturgy/data.json';
import { useBrisaColors } from '../../src/services/brisaPreferences';

// O JSON entra no app por tools/liturgy/import-package.mjs, que confere estrutura, cobertura e licença.
const catalog = data as unknown as Catalog;
const colorNames = { ...COLOR_NAMES, gold: 'Dourado' };
const colorSwatches = { ...COLOR_SWATCH, gold: '#DDB66F' };

export default function LiturgyScreen() {
  const colors = useBrisaColors();
  const [date, setDate] = useState(localTodayISO);
  const fullDate = formatLongDate(date);
  const isToday = date === localTodayISO();
  const query = useMemo(() => queryDay(catalog, date), [date]);

  useFocusEffect(useCallback(() => {
    let shownToday = localTodayISO();
    setDate(shownToday);
    // O app pode voltar do segundo plano noutro dia sem a aba perder o foco.
    // Quem estava em "hoje" passa para o novo dia; um dia escolhido de propósito fica.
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

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <LinearGradient
        pointerEvents="none"
        colors={[colors.cardSoft, colors.background]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.dateRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dia anterior" onPress={() => shiftDate(-1)} style={styles.arrow}>
          <Feather name="chevron-left" color={colors.accent} size={22} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isToday ? fullDate + '. Hoje' : 'Voltar para hoje. ' + fullDate}
          disabled={isToday}
          onPress={() => setDate(localTodayISO())}
          style={styles.date}
        >
          <Text style={[styles.dateLabel, { color: colors.textPrimary }]}>
            {fullDate.replace(/^./, (first) => first.toUpperCase())}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Próximo dia" onPress={() => shiftDate(1)} style={styles.arrow}>
          <Feather name="chevron-right" color={colors.accent} size={22} />
        </Pressable>
      </View>
      <ScrollView testID="brisa-liturgy-body" key={date} style={styles.scroll} contentContainerStyle={styles.content}>
        {query.status === 'dia' ? <DayReadings day={query.day} /> : <Unavailable query={query} />}
      </ScrollView>
    </SafeAreaView>
  );
}

// "2026-12-13" vira "13/12/2026".
const shortDate = (date: string) => date.split('-').reverse().join('/');

function Unavailable({ query }: { query: Exclude<DayQuery, { status: 'dia' }> }) {
  const colors = useBrisaColors();
  return (
    <View style={[styles.dayCard, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
      <Text accessibilityRole="header" style={[styles.dayTitle, { color: colors.textPrimary }]}>Leituras indisponíveis</Text>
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
  const [selectedFormId, selectForm] = useState(day.forms[0].id);
  const form = day.forms.find(({ id }) => id === selectedFormId) ?? day.forms[0];
  // Uma linha por edição usada neste formulário; cada leitura aponta a sua quando há mais de uma.
  const sources = [...new Map(form.readings.flatMap(({ source }) => (source ? [[source.id, source] as const] : []))).values()];
  const notice = notices[form.completeness];

  return (
    <>
      <View style={[styles.dayCard, { borderColor: colors.purpleSoft, backgroundColor: colors.cardSoft }]}>
        <Text style={[styles.calendarLabel, { color: colors.purpleSoft }]}>Calendário Romano atual</Text>
        <View style={styles.metaRow}>
          {day.color && <View style={[styles.swatch, { backgroundColor: colorSwatches[day.color], borderColor: colors.purpleSoft }]} />}
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {[day.color && colorNames[day.color], day.rank, day.season].filter(Boolean).join(' · ')}
          </Text>
        </View>
        <Text accessibilityRole="header" style={[styles.dayTitle, { color: colors.textPrimary }]}>{day.title}</Text>
      </View>
      {sources.length === 1 && <Text style={[styles.credit, { color: colors.purpleSoft }]}>{sources[0].edition}</Text>}
      {day.forms.length > 1 ? (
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
                  borderColor: selected ? colors.accent : colors.cardBorder,
                  backgroundColor: selected ? colors.cardSoft : colors.card,
                }]}
              >
                <Text style={[styles.formLabel, { color: colors.textPrimary }]}>{option.name}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={[styles.credit, { color: colors.textSecondary }]}>{form.name}</Text>
      )}
      {notice && (
        <Text accessibilityLiveRegion="polite" style={[styles.credit, { color: colors.textSecondary }]}>{notice}</Text>
      )}
      <View style={styles.readings}>
        {form.readings.map((reading, index) => (
          <View key={index} style={[styles.reading, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.accent }]}>
            <Text accessibilityRole="header" style={[styles.readingTitle, { color: colors.textPrimary }]}>{reading.title}</Text>
            <Text style={[styles.reference, { color: colors.purpleSoft }]}>{reading.reference}</Text>
            {reading.response && (
              <Text style={[styles.reference, { color: colors.purpleSoft }]}>{/^R\.?\s/i.test(reading.response) ? reading.response : 'Resposta: ' + reading.response}</Text>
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
          </View>
        ))}
        {sources.length > 0 && <Text style={[styles.footer, { color: colors.textSecondary }]}>
          {sources.map(({ credit }) => credit).join('\n')}
        </Text>}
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
    <View>
      {variant.condition && <Text style={[styles.meta, { color: colors.textSecondary }]}>{variant.condition}</Text>}
      {continuation ? <Text style={[styles.reference, { color: colors.purpleSoft }]}>{label}</Text> : (
        <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ expanded }} aria-expanded={expanded}
          onPress={() => setExpanded(!expanded)}
          style={styles.variant}>
          <Text style={[styles.reference, { color: colors.purpleSoft, flexShrink: 1 }]}>{label}</Text>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.accent} accessible={false} />
        </Pressable>
      )}
      {(continuation || expanded) && <>
        {variant.text.paragraphs?.map((paragraph, index) => <ReadingText key={index} prayer>{paragraph}</ReadingText>)}
        {variant.text.source && <Text style={[styles.footer, { color: colors.textSecondary }]}>{variant.text.source.credit}</Text>}
        {variant.text.evidence?.map(({ credit }) => <Text key={credit} style={[styles.footer, { color: colors.textSecondary }]}>{credit}</Text>)}
      </>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  dateRow: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  arrow: { width: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  date: { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', paddingVertical: 5, paddingHorizontal: 4 },
  dateLabel: { textAlign: 'center', fontFamily: typography.semibold, fontSize: 17 },
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 24, gap: 12 },
  dayCard: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 7 },
  dayTitle: { fontFamily: typography.bold, fontSize: 19 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meta: { flexShrink: 1, fontFamily: typography.interface, fontSize: 14 },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
  calendarLabel: { fontFamily: typography.reading, fontSize: 15 },
  credit: { fontFamily: typography.interface, fontSize: 14, paddingHorizontal: 6 },
  forms: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  form: { borderRadius: 12, borderWidth: 1, minHeight: 48, justifyContent: 'center', maxWidth: '100%', paddingHorizontal: 12, paddingVertical: 7 },
  formLabel: { fontFamily: typography.semibold, fontSize: 14 },
  readings: { paddingHorizontal: 6 },
  reading: { paddingVertical: 14 },
  readingTitle: { fontFamily: typography.bold, fontSize: 21 },
  reference: { fontFamily: typography.reading, fontSize: 16, marginTop: 4, marginBottom: 6 },
  paragraph: { marginTop: 7 },
  variant: { minHeight: 44, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  footer: { fontFamily: typography.interface, fontSize: 12, marginTop: 10 },
});
