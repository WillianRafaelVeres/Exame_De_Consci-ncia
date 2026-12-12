import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ReadingText } from '../../src/components/ReadingText';
import { typography } from '../../src/constants/typography';
import { addDays, COLOR_NAMES, COLOR_SWATCH, formatLongDate, localTodayISO } from '../../src/breviario/ui/format';
import { resolveDay, type Catalog, type ResolvedDay } from '../../src/liturgy/catalog';
import data from '../../src/liturgy/data.json';
import { useBrisaColors } from '../../src/services/brisaPreferences';

// A estrutura e a cobertura do JSON são conferidas por tools/liturgy/check-catalog.mjs.
const catalog = data as Catalog;
const days = new Map(catalog.days.map((day) => [day.date, day]));
const colorNames = { ...COLOR_NAMES, gold: 'Dourado' };
const colorSwatches = { ...COLOR_SWATCH, gold: '#DDB66F' };

export default function LiturgyScreen() {
  const colors = useBrisaColors();
  const [date, setDate] = useState(localTodayISO);
  const fullDate = formatLongDate(date);
  const isToday = date === localTodayISO();
  const day = useMemo(() => {
    const entry = days.get(date);
    return entry ? resolveDay(entry, catalog.verses) : null;
  }, [date]);

  useFocusEffect(useCallback(() => {
    setDate(localTodayISO());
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
            {fullDate.replace(', ', ',\n').replace(/^./, (first) => first.toUpperCase())}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Próximo dia" onPress={() => shiftDate(1)} style={styles.arrow}>
          <Feather name="chevron-right" color={colors.accent} size={22} />
        </Pressable>
      </View>
      <ScrollView key={date} style={styles.scroll} contentContainerStyle={styles.content}>
        {day ? <DayReadings day={day} /> : (
          <View style={[styles.dayCard, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
            <Text accessibilityRole="header" style={[styles.dayTitle, { color: colors.textPrimary }]}>Leituras indisponíveis</Text>
            <Text accessibilityLiveRegion="polite" style={[styles.meta, { color: colors.textSecondary }]}>
              As leituras desta data ainda não estão no acervo offline.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DayReadings({ day }: { day: ResolvedDay }) {
  const colors = useBrisaColors();
  const [selectedFormId, selectForm] = useState(day.forms[0].id);
  const form = day.forms.find(({ id }) => id === selectedFormId) ?? day.forms[0];

  return (
    <>
      <View style={[styles.dayCard, { borderColor: colors.purpleSoft, backgroundColor: colors.cardSoft }]}>
        <Text style={[styles.calendarLabel, { color: colors.purpleSoft }]}>Calendário Romano atual</Text>
        <View style={styles.metaRow}>
          <View style={[styles.swatch, { backgroundColor: colorSwatches[day.color], borderColor: colors.purpleSoft }]} />
          <Text style={[styles.meta, { color: colors.textSecondary }]}>
            {[colorNames[day.color], day.rank, day.season].join(' · ')}
          </Text>
        </View>
        <Text accessibilityRole="header" style={[styles.dayTitle, { color: colors.textPrimary }]}>{day.title}</Text>
      </View>
      <Text style={[styles.credit, { color: colors.purpleSoft }]}>{catalog.edition}</Text>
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
      <View style={styles.readings}>
        {form.readings.map((reading, index) => (
          <View key={index} style={[styles.reading, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.accent }]}>
            <Text accessibilityRole="header" style={[styles.readingTitle, { color: colors.textPrimary }]}>{reading.title}</Text>
            <Text style={[styles.reference, { color: colors.purpleSoft }]}>{reading.reference}</Text>
            {reading.paragraphs.map((paragraph, paragraphIndex) => (
              <ReadingText key={paragraphIndex} prayer verses={reading.kind === 'psalm'} style={styles.paragraph}>
                {paragraph}
              </ReadingText>
            ))}
          </View>
        ))}
        <Text style={[styles.footer, { color: colors.textSecondary }]}>
          {catalog.editionCredit}{'\n'}{catalog.calendarCredit}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  dateRow: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  arrow: { width: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  date: { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center', paddingVertical: 8, paddingHorizontal: 4 },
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
  footer: { fontFamily: typography.interface, fontSize: 12, marginTop: 10 },
});
