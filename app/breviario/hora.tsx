import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Header } from '../../src/components/Header';
import { useBrisaAppearance, useBrisaColors } from '../../src/services/brisaPreferences';
import { theme } from '../../src/constants/theme';
import { HOUR_NAMES_PT, type Day, type HourIndex } from '../../src/breviario';
import { useOffice } from '../../src/breviario/ui/hooks';
import { useStaleOffice } from '../../src/breviario/ui/useToday';
import { OfficeBlock } from '../../src/breviario/ui/OfficeBlock';
import { splitCompletasExam } from '../../src/breviario/completasExam';
import { typography } from '../../src/constants/typography';
import { useOfficeColors } from '../../src/breviario/ui/colors';
import {
  FONT_SCALE_MAX,
  FONT_SCALE_MIN,
  useBreviarioPrefs,
} from '../../src/breviario/ui/prefs';
import { LanguagePicker } from '../../src/breviario/ui/LanguagePicker';
import { addDays, formatLongDate, localTodayISO, parseOfficeDate, titleOf } from '../../src/breviario/ui/format';
import { learningNotes, SECTIONS } from '../../src/breviario/learn';
import { SectionNote } from '../../src/breviario/ui/Learn';
import { isPrayed, usePrayedHours } from '../../src/breviario/ui/progress';

function parseHour(v: string | undefined): HourIndex {
  const n = Number(v);
  return (Number.isInteger(n) && n >= 0 && n <= 7 ? n : 1) as HourIndex;
}

export default function HoraScreen() {
  const colors = useBrisaColors();
  const paper = useBrisaAppearance() === 'paper';
  const officeColors = useOfficeColors();
  const styles = makeStyles(colors, officeColors);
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
  useStaleOffice(date, hour, useCallback(() => router.dismissTo({
    pathname: '/(tabs)/breviario', params: { data: localTodayISO(), retorno: String(Date.now()) },
  }), [router]));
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
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
      <Header
        title={HOUR_NAMES_PT[hour]}
        onBack={() => router.canGoBack() ? router.back() : openHours()}
        rightLabel="Horas do dia"
        rightIcon={<Feather name="clock" size={20} color={colors.accent} />}
        onRightPress={openHours}
      />
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.headerDate}>{formatLongDate(date)}</Text>
          <Text style={styles.headerSub}>Ofício: edição de 1962</Text>
        </View>
        <TouchableOpacity
          onPress={() => setPrefs({ learn: !prefs.learn })}
          style={[styles.helpButton, prefs.learn && styles.learnOn]}
          accessibilityRole="button"
          accessibilityLabel="Como rezar"
          accessibilityState={{ expanded: prefs.learn }}
          aria-expanded={prefs.learn}
        >
          <Feather name="help-circle" size={23} color={prefs.learn ? officeColors.latin : colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setShowSettings((s) => !s)}
          style={styles.headerButton}
          accessibilityRole="button"
          accessibilityLabel="Opções de leitura"
        >
          <Feather name="type" size={21} color={showSettings ? colors.accent : colors.textPrimary} />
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
              trackColor={{ true: colors.accentDark, false: colors.cardSoft }}
              thumbColor={prefs.markDrafts ? colors.accent : colors.textMuted}
            />
          </View>
        </View>
      )}

      {result.state === 'loading' && (
        <View style={styles.center}>
          <ActivityIndicator color={colors.accent} />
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
        <ScrollView testID="brisa-office-body" ref={scroll} key={`${date}-${hour}-${scrollRevision}`} contentContainerStyle={styles.list}>
          <OfficeHeader
            day={result.data.day}
            hour={hour}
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
                      <Text style={[styles.examButtonText, paper && { color: colors.white }]}>Iniciar exame</Text>
                      <Feather name="arrow-right" size={20} color={paper ? colors.white : colors.accent} />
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
              color={prayed ? colors.background : colors.accent}
            />
            <Text style={[styles.prayedText, prayed && styles.prayedTextOn]}>
              {prayed ? `${HOUR_NAMES_PT[hour]} rezada` : `Marcar ${HOUR_NAMES_PT[hour]} como rezada`}
            </Text>
          </TouchableOpacity>
          <View style={styles.navRow}>
            <TouchableOpacity style={styles.navButton} onPress={prev}>
              <Feather name="chevron-left" size={18} color={colors.accent} />
              <Text style={styles.navText}>{HOUR_NAMES_PT[hour === 0 ? 7 : hour - 1]}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navButton} onPress={next}>
              <Text style={styles.navText}>{HOUR_NAMES_PT[hour === 7 ? 0 : hour + 1]}</Text>
              <Feather name="chevron-right" size={18} color={colors.accent} />
            </TouchableOpacity>
          </View>
          {prefs.learn && (
            <TouchableOpacity
              accessibilityRole="link"
              onPress={() => router.push('/breviario/guia')}
              style={styles.guideLink}
            >
              <Text style={styles.guideText}>Guia completo do Breviário</Text>
              <Feather name="chevron-right" size={16} color={officeColors.latin} />
            </TouchableOpacity>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function OfficeHeader({ day, hour, onInfo }: { day: Day; hour: HourIndex; onInfo: () => void }) {
  const colors = useBrisaColors();
  const officeColors = useOfficeColors();
  const styles = makeStyles(colors, officeColors);
  const vespersOfNext = hour === 6 && day.vespers.kind === 'first';
  const celebration = vespersOfNext ? day.vespers : day;
  const comms = hour === 6 ? day.vespers.commemorations : hour === 1 ? day.commemorations : [];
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
      <TouchableOpacity accessibilityRole="link" onPress={onInfo} style={styles.creditsLink}>
        <Feather name="info" size={16} color={colors.accent} />
        <Text style={styles.hoursLinkText}>Sobre os textos e créditos</Text>
      </TouchableOpacity>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>, officeColors: ReturnType<typeof useOfficeColors>) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 3,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  headerButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  helpButton: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  learnOn: { backgroundColor: 'rgba(200,181,225,0.14)' },
  guideLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: 8 },
  guideText: { color: officeColors.latin, fontFamily: typography.semibold, fontSize: 14, flexShrink: 1 },
  prayedButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: theme.spacing.lg,
    paddingVertical: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.accentDark,
  },
  prayedButtonOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  prayedText: { color: colors.accent, fontWeight: '800', fontSize: theme.fontSize.md },
  prayedTextOn: { color: colors.background },
  headerText: { flex: 1, minWidth: 0 },
  headerDate: { color: colors.textPrimary, fontSize: 15, fontFamily: typography.semibold },
  headerSub: { color: colors.textMuted, fontSize: theme.fontSize.sm, marginTop: 1 },
  hoursLinkText: { color: colors.accent, fontFamily: typography.semibold, fontSize: 14 },
  settings: {
    backgroundColor: colors.backgroundAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
    padding: theme.spacing.md,
    gap: theme.spacing.md,
  },
  settingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settingsLabel: { color: colors.textSecondary, fontSize: theme.fontSize.sm, flex: 1 },
  fontButtons: { flexDirection: 'row', gap: theme.spacing.sm },
  fontButton: {
    minWidth: 46,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontButtonText: { color: colors.textPrimary, fontWeight: '800', fontSize: 14 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg, gap: theme.spacing.md },
  message: { color: colors.textSecondary, fontSize: theme.fontSize.md, textAlign: 'center', lineHeight: 22 },
  retryButton: {
    backgroundColor: colors.accent,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: 10,
  },
  retryText: { color: colors.background, fontWeight: '800' },
  list: { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.xxl },
  sectionTitle: { color: colors.textPrimary, fontFamily: typography.bold, fontSize: 20, paddingTop: 12 },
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
    backgroundColor: colors.purple,
  },
  examButtonText: { color: colors.textPrimary, fontFamily: typography.semibold, fontSize: 16, flexShrink: 1 },
  celebration: { paddingTop: theme.spacing.md, paddingBottom: theme.spacing.sm },
  celebrationKicker: {
    color: officeColors.rubric,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  celebrationTitle: { color: colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800', lineHeight: 22 },
  celebrationComm: { color: colors.textSecondary, fontSize: theme.fontSize.sm, marginTop: 2 },
  creditsLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7 },
  navRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  navButton: {
    minHeight: 48, maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.card,
  },
  navText: { flexShrink: 1, color: colors.accent, fontWeight: '800', fontSize: theme.fontSize.sm },
});
