import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { theme } from '../../src/constants/theme';
import { HOUR_NAMES_PT, statusSummary, type Day, type HourIndex, type OfficeHour } from '../../src/breviario';
import { useOffice } from '../../src/breviario/ui/hooks';
import { OfficeBlock } from '../../src/breviario/ui/OfficeBlock';
import { splitCompletasExam } from '../../src/breviario/completasExam';
import { typography } from '../../src/constants/typography';
import { breviarioColors } from '../../src/breviario/ui/colors';
import {
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  useBreviarioPrefs,
  type ReadingMode,
} from '../../src/breviario/ui/prefs';
import { LanguagePicker } from '../../src/breviario/ui/LanguagePicker';
import { addDays, formatLongDate, localTodayISO, parseOfficeDate, titleOf } from '../../src/breviario/ui/format';
import { learningNotes, SECTIONS } from '../../src/breviario/learn';
import { SectionNote } from '../../src/breviario/ui/Learn';
import { isPrayed, usePrayedHours } from '../../src/breviario/ui/progress';

const HELP_COLOR = '#C8B5E1';

function parseHour(v: string | undefined): HourIndex {
  const n = Number(v);
  return (Number.isInteger(n) && n >= 0 && n <= 7 ? n : 1) as HourIndex;
}

export default function HoraScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ data?: string; hora?: string; retomar?: string }>();
  const date = parseOfficeDate(params.data) ?? localTodayISO();
  const hour = parseHour(params.hora);
  const [retry, setRetry] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [prefs, setPrefs] = useBreviarioPrefs();
  const result = useOffice(date, hour, retry);
  const scroll = useRef<ScrollView>(null);
  const [scrollRevision, setScrollRevision] = useState(0);
  const resumePending = useRef(false);

  const go = useCallback(
    (d: string, h: HourIndex) => router.replace({ pathname: '/breviario/hora', params: { data: d, hora: String(h) } }),
    [router],
  );
  const openHours = () => router.dismissTo({
    pathname: '/(tabs)/breviario', params: { data: date, retorno: String(Date.now()) },
  });
  const prev = () => (hour === 0 ? go(addDays(date, -1), 7) : go(date, (hour - 1) as HourIndex));
  const next = () => (hour === 7 ? go(addDays(date, 1), 0) : go(date, (hour + 1) as HourIndex));

  const onHourLink = useCallback((h: HourIndex) => go(date, h), [go, date]);
  const [prayedMask, togglePrayed] = usePrayedHours(date);
  const prayed = isPrayed(prayedMask, hour);
  const notes = useMemo(
    () => (prefs.learn && result.state === 'ready' ? learningNotes(result.data.office.blocks) : []),
    [prefs.learn, result],
  );
  const examSection = useMemo(() => {
    if (hour !== 7 || result.state !== 'ready' || result.data.office.date !== date) return null;
    for (const block of result.data.office.blocks) {
      const parts = splitCompletasExam(block);
      if (parts) return { block, ...parts };
    }
    return null;
  }, [date, hour, result]);

  useFocusEffect(useCallback(() => {
    if (params.retomar !== 'confiteor' || !examSection) return;
    // A volta pode reutilizar a tela anterior. Meça o Confiteor no leitor visível.
    resumePending.current = true;
    setScrollRevision((revision) => revision + 1);
    return () => { resumePending.current = false; };
  }, [params.retomar, examSection]));

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.canGoBack() ? router.back() : openHours()}
          style={styles.headerButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Feather name="arrow-left" size={22} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>{HOUR_NAMES_PT[hour]}</Text>
          <Text style={styles.headerSub}>
            {formatLongDate(date)}
          </Text>
          <Text style={styles.headerSub}>Ofício: edição de 1962</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Horas do dia" onPress={openHours} style={styles.hoursLink}>
            <Text style={styles.hoursLinkText}>Horas do dia</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={() => setPrefs({ learn: !prefs.learn })}
          style={[styles.helpButton, prefs.learn && styles.learnOn]}
          accessibilityRole="button"
          accessibilityLabel="Como rezar"
          accessibilityState={{ expanded: prefs.learn }}
          aria-expanded={prefs.learn}
        >
          <Feather name="help-circle" size={23} color={prefs.learn ? HELP_COLOR : theme.colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowSettings((s) => !s)}
          style={styles.headerButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Opções de leitura"
        >
          <Feather name="type" size={21} color={showSettings ? theme.colors.accent : theme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      {showSettings && (
        <View style={styles.settings}>
          <LanguagePicker />
          <View style={styles.settingsRow}>
            <Text style={styles.settingsLabel}>Tamanho da letra</Text>
            <View style={styles.fontButtons}>
              <TouchableOpacity
                style={styles.fontButton}
                onPress={() => setPrefs({ fontScale: prefs.fontScale - 0.1 })}
                disabled={prefs.fontScale <= FONT_SCALE_MIN}
                accessibilityLabel="Diminuir letra"
              >
                <Text style={styles.fontButtonText}>A−</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.fontButton}
                onPress={() => setPrefs({ fontScale: prefs.fontScale + 0.1 })}
                disabled={prefs.fontScale >= FONT_SCALE_MAX}
                accessibilityLabel="Aumentar letra"
              >
                <Text style={[styles.fontButtonText, { fontSize: 18 }]}>A+</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.settingsRow}>
            <Text style={styles.settingsLabel}>Destacar rascunhos de tradução</Text>
            <Switch
              value={prefs.markDrafts}
              onValueChange={(v) => setPrefs({ markDrafts: v })}
              trackColor={{ true: theme.colors.accentDark, false: theme.colors.cardSoft }}
              thumbColor={prefs.markDrafts ? theme.colors.accent : theme.colors.textMuted}
            />
          </View>
        </View>
      )}

      {result.state === 'loading' && (
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.accent} />
        </View>
      )}
      {(result.state === 'error' || result.state === 'unavailable') && (
        <View style={styles.center}>
          <Text style={styles.message}>{result.message}</Text>
          {result.state === 'error' && (
            <TouchableOpacity style={styles.retryButton} onPress={() => setRetry((n) => n + 1)}>
              <Text style={styles.retryText}>Tentar novamente</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
      {result.state === 'out-of-range' && (
        <View style={styles.center}>
          <Text style={styles.message}>Esta data está fora do período do Breviário deste app.</Text>
        </View>
      )}
      {result.state === 'ready' && (
        // Uma hora tem no máximo ~20 blocos (Matinas): desenha tudo de uma vez, sem virtualização.
        <ScrollView ref={scroll} key={`${date}-${hour}-${scrollRevision}`} contentContainerStyle={styles.list}>
          <OfficeHeader
            day={result.data.day}
            office={result.data.office}
            hour={hour}
            mode={prefs.mode}
            markDrafts={prefs.markDrafts}
            onInfo={() => router.push('/breviario/creditos')}
          />
          {result.data.office.blocks.map((b, i) => {
            const section = notes[i];
            const note = section ? <SectionNote text={SECTIONS[section].text} /> : null;
            return (
              <React.Fragment key={`${b.id}-${i}`}>
                {b === examSection?.block ? (
                  <>
                    <Text accessibilityRole="header" style={styles.sectionTitle}>Abertura</Text>
                    {prefs.learn && <SectionNote text="Leia o versículo e depois a resposta." />}
                    <OfficeBlock block={examSection.opening} prefs={prefs} onHourLink={onHourLink} />
                    <Text accessibilityRole="header" style={styles.sectionTitle}>Exame de consciência</Text>
                    {note}
                    <OfficeBlock block={examSection.exam} prefs={prefs} onHourLink={onHourLink} />
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel="Iniciar exame"
                      onPress={() => router.push({ pathname: '/exam', params: { completas: date } })}
                      style={styles.examButton}
                    >
                      <Text style={styles.examButtonText}>Iniciar exame</Text>
                      <Feather name="arrow-right" size={20} color={theme.colors.accent} />
                    </TouchableOpacity>
                    <View onLayout={(event) => {
                      const { y } = event.nativeEvent.layout;
                      if (resumePending.current && y > 0 && scroll.current) {
                        resumePending.current = false;
                        scroll.current.scrollTo({ y, animated: false });
                      }
                    }}>
                      <Text accessibilityRole="header" style={styles.sectionTitle}>Confiteor</Text>
                      <OfficeBlock block={examSection.confiteor} prefs={prefs} onHourLink={onHourLink} />
                    </View>
                  </>
                ) : (
                  <>
                    {note}
                    <OfficeBlock block={b} prefs={prefs} onHourLink={onHourLink} />
                  </>
                )}
              </React.Fragment>
            );
          })}
          <TouchableOpacity
            style={[styles.prayedButton, prayed && styles.prayedButtonOn]}
            onPress={() => togglePrayed(hour, !prayed)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: prayed }}
          >
            <Feather
              name={prayed ? 'check-circle' : 'circle'}
              size={20}
              color={prayed ? theme.colors.background : theme.colors.accent}
            />
            <Text style={[styles.prayedText, prayed && styles.prayedTextOn]}>
              {prayed ? `${HOUR_NAMES_PT[hour]} rezada` : `Marcar ${HOUR_NAMES_PT[hour]} como rezada`}
            </Text>
          </TouchableOpacity>
          <View style={styles.navRow}>
            <TouchableOpacity style={styles.navButton} onPress={prev}>
              <Feather name="chevron-left" size={18} color={theme.colors.accent} />
              <Text style={styles.navText}>{HOUR_NAMES_PT[hour === 0 ? 7 : hour - 1]}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navButton} onPress={next}>
              <Text style={styles.navText}>{HOUR_NAMES_PT[hour === 7 ? 0 : hour + 1]}</Text>
              <Feather name="chevron-right" size={18} color={theme.colors.accent} />
            </TouchableOpacity>
          </View>
          {prefs.learn && (
            <TouchableOpacity
              accessibilityRole="link"
              onPress={() => router.push('/breviario/guia')}
              style={styles.guideLink}
            >
              <Text style={styles.guideText}>Guia completo do Breviário</Text>
              <Feather name="chevron-right" size={16} color={HELP_COLOR} />
            </TouchableOpacity>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function OfficeHeader({
  day,
  office,
  hour,
  mode,
  markDrafts,
  onInfo,
}: {
  day: Day;
  office: OfficeHour;
  hour: HourIndex;
  mode: ReadingMode;
  markDrafts: boolean;
  onInfo: () => void;
}) {
  const vespersOfNext = hour === 6 && day.vespers.kind === 'first';
  const celebration = vespersOfNext ? day.vespers : day;
  const comms = hour === 6 ? day.vespers.commemorations : hour === 1 ? day.commemorations : [];
  const summary = useMemo(() => statusSummary(office), [office]);
  const total = summary.t + summary.r + summary.a + summary.l + summary.m + summary.e;
  const draftPct = total ? Math.round((100 * summary.r) / total) : 0;
  const unreviewed = summary.t + summary.r;

  return (
    <View>
      <View style={styles.celebration}>
        {vespersOfNext && <Text style={styles.celebrationKicker}>I Vésperas</Text>}
        <Text style={styles.celebrationTitle}>{titleOf(celebration)}</Text>
        {comms.map((c, i) => (
          <Text key={i} style={styles.celebrationComm}>
            Comemoração: {c.pt ?? c.la}
          </Text>
        ))}
      </View>
      {mode !== 'la' && unreviewed > 0 && (
        <TouchableOpacity style={styles.review} onPress={onInfo} activeOpacity={0.8}>
          <Feather name="edit-3" size={15} color={theme.colors.warning} />
          <Text style={styles.reviewText}>
            Tradução em revisão.
            {draftPct > 0
              ? ` ${draftPct < 1 ? 'Menos de 1' : draftPct}% desta hora é rascunho de tradução feito por IA${markDrafts ? ', marcado na margem' : ''}.`
              : ''}{' '}
            O texto oficial é o latim.
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
  },
  headerButton: { padding: theme.spacing.xs, borderRadius: 10 },
  helpButton: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  learnOn: { backgroundColor: 'rgba(200,181,225,0.14)' },
  guideLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: 8 },
  guideText: { color: HELP_COLOR, fontFamily: typography.semibold, fontSize: 14, flexShrink: 1 },
  prayedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: theme.spacing.lg,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.accentDark,
  },
  prayedButtonOn: { backgroundColor: theme.colors.accent, borderColor: theme.colors.accent },
  prayedText: { color: theme.colors.accent, fontWeight: '800', fontSize: theme.fontSize.md },
  prayedTextOn: { color: theme.colors.background },
  headerText: { flex: 1 },
  headerTitle: { color: theme.colors.textPrimary, fontSize: theme.fontSize.lg, fontWeight: '800' },
  headerSub: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginTop: 1 },
  hoursLink: { minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center' },
  hoursLinkText: { color: theme.colors.accent, fontFamily: typography.semibold, fontSize: 14 },
  settings: {
    backgroundColor: theme.colors.backgroundAlt,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  settingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settingsLabel: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, flex: 1 },
  fontButtons: { flexDirection: 'row', gap: theme.spacing.sm },
  fontButton: {
    minWidth: 46,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    backgroundColor: theme.colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontButtonText: { color: theme.colors.textPrimary, fontWeight: '800', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg, gap: theme.spacing.md },
  message: { color: theme.colors.textSecondary, fontSize: theme.fontSize.md, textAlign: 'center', lineHeight: 22 },
  retryButton: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
  },
  retryText: { color: theme.colors.background, fontWeight: '800' },
  list: { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.xxl },
  sectionTitle: { color: theme.colors.textPrimary, fontFamily: typography.bold, fontSize: 20, paddingTop: 12 },
  examButton: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    borderRadius: theme.radius.md,
    backgroundColor: theme.colors.purple,
  },
  examButtonText: { color: theme.colors.textPrimary, fontFamily: typography.semibold, fontSize: 16, flexShrink: 1 },
  celebration: { paddingTop: theme.spacing.md, paddingBottom: theme.spacing.sm },
  celebrationKicker: {
    color: breviarioColors.rubric,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  celebrationTitle: { color: theme.colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800', lineHeight: 22 },
  celebrationComm: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, marginTop: 2 },
  review: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    backgroundColor: 'rgba(201,146,76,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(201,146,76,0.3)',
    borderRadius: theme.radius.md,
    padding: 10,
    marginBottom: theme.spacing.xs,
  },
  reviewText: { flex: 1, color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 18 },
  navRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  navButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    backgroundColor: theme.colors.card,
  },
  navText: { color: theme.colors.accent, fontWeight: '800', fontSize: theme.fontSize.sm },
});
