import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, AppState, BackHandler, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type DimensionValue } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { CompletionModal } from '../../src/components/CompletionModal';
import { Button } from '../../src/components/Button';
import { useVault } from '../../src/context/VaultAuthContext';
import { localTodayISO } from '../../src/breviario/ui/format';
import { buildExamEntry, emptySection, markedQuestionKeys, questionsForExam } from '../../src/content/privateExam';
import {
  EXAM_NOTE_LIMIT, EXAM_PURPOSE_LIMIT, pendingExamPurpose,
  type ExamMode, type ExamSectionDraft, type PurposeReview,
} from '../../src/vault/examJournal';
import type { ExamPurposeReview } from '../../src/vault/examDeposits';
import { ExamRecorder } from '../../src/vault/examRecorder';
import { updateExamStatus, useExamStatus } from '../../src/services/examStatus';
import { Header } from '../../src/components/Header';
import { ReadingText } from '../../src/components/ReadingText';
import { typography } from '../../src/constants/typography';
import { openingPrayer, contritionPrayer } from '../../src/content/examPrayers';
import { confessionReadingSources } from '../../src/content/confessionReading';
import { SIN_SOURCE_GROUP_LABEL } from '../../src/constants/sinSources';
import { useBrisaAppearance, useBrisaColors, useBrisaPreferences } from '../../src/services/brisaPreferences';
import { useBreviarioPrefs } from '../../src/breviario/ui/prefs';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';
import {
  type ExamSource,
  capitalSinExam,
  commandmentExam,
  gratitudeReflections,
  heavenReflectionIntro,
  omissionExam,
  questionsByRoot,
} from '../../src/data/examContent';

const purposeOptions: { value: PurposeReview; label: string }[] = [
  { value: 'kept', label: 'Cumpri' }, { value: 'partly', label: 'Em parte' }, { value: 'missed', label: 'Não cumpri' },
];
const AUTOSAVE_MS = 1500;

type ConfessionOrigin = '/confession' | '/(tabs)/exam';
type ExamStep =
  | { kind: 'source'; source: ExamSource }
  | { kind: 'roots' };

const dailySteps: ExamStep[] = [
  ...[...commandmentExam, ...omissionExam].map((source): ExamStep => ({ kind: 'source', source })),
  { kind: 'roots' },
];

const confessionSteps: ExamStep[] = confessionReadingSources.map((source) => ({ kind: 'source', source }));

function nextButtonTitle(steps: ExamStep[], position: number, last: number): string {
  if (position === last) return 'Concluir exame';
  if (position === 0) return 'Começar';
  if (position === 1) return 'Continuar';

  const current = steps[position - 2];
  const next = steps[position - 1];
  if (!next) return 'Ato de contrição';
  if (next.kind === 'roots') return 'Raízes';
  if (next.source.type === 'commandment') return 'Próximo mandamento';
  if (current.kind !== 'source' || next.source.type !== current.source.type) {
    return next.source.type === 'capital_sin' ? 'Pecados capitais' : SIN_SOURCE_GROUP_LABEL[next.source.type];
  }
  return 'Próximo';
}

export default function ExamScreen() {
  const { mode, completas, origem } = useLocalSearchParams<{ mode?: string; completas?: string; origem?: string }>();
  const examMode = mode === 'confession' ? 'confession' : 'daily';
  const officeDate = examMode === 'daily' && typeof completas === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(completas)
    ? completas
    : undefined;
  const confessionOrigin: ConfessionOrigin = origem === 'aba-exame' ? '/(tabs)/exam' : '/confession';
  // A chave não depende do Cofre: bloquear ou desbloquear não pode reiniciar o exame.
  return (
    <ExamReading
      key={officeDate ?? examMode}
      mode={examMode}
      officeDate={officeDate}
      confessionOrigin={confessionOrigin}
    />
  );
}

function ExamReading({ mode, officeDate, confessionOrigin }: { mode: ExamMode; officeDate?: string; confessionOrigin: ConfessionOrigin }) {
  const colors = useBrisaColors();
  const paper = useBrisaAppearance() === 'paper';
  const graveColor = paper ? colors.error : '#E08179';
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const router = useRouter();
  const [{ fontScale }] = useBreviarioPrefs();
  const { ready: motionReady, reduced } = useReducedMotion();
  const scroll = useRef<ScrollView>(null);
  const opacity = useRef(new Animated.Value(1)).current;
  const first = officeDate ? 2 : 0;
  const [position, setPosition] = useState(first);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [completed, setCompleted] = useState(false);
  const { vault, status, generation, unavailableMessage } = useVault();
  const [recorded, setRecorded] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [finishFailed, setFinishFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [entryId] = useState(() => randomUUID());
  const [examDate] = useState(localTodayISO);
  const [sections, setSections] = useState<Record<string, ExamSectionDraft>>({});
  const [purpose, setPurpose] = useState('');
  const [review, setReview] = useState<ExamPurposeReview>();
  const [recorder] = useState(() => new ExamRecorder((entry, answer) => vault.saveExam(entry, answer)));
  const { preferences: { examProfile: profile }, ready: preferencesReady } = useBrisaPreferences();
  const { purposeFrom } = useExamStatus();
  // Só com o Cofre já aberto. Sem ele, o exame segue apenas com o que foi marcado agora.
  const [pastMarks, setPastMarks] = useState<string[]>([]);
  const [pendingPurpose, setPendingPurpose] = useState<ReturnType<typeof pendingExamPurpose>>(null);
  const canRecord = vault.available;
  const relatedQuestions = new Set([...pastMarks, ...markedQuestionKeys(Object.values(sections))]);

  useEffect(() => {
    if (!generation) {
      setPastMarks([]);
      setPendingPurpose(null);
      return;
    }
    let current = true;
    void vault.readExamJournal().then((journal) => {
      if (!current) return;
      const entries = journal.entries.filter(({ id }) => id !== entryId);
      setPastMarks(markedQuestionKeys(entries.flatMap((entry) => entry.sections)));
      setPendingPurpose(pendingExamPurpose({ ...journal, entries }, examDate));
    }).catch(() => undefined);
    return () => { current = false; };
  }, [entryId, examDate, generation, vault]);

  const draftEntry = useCallback((finished: boolean) => buildExamEntry({
    id: entryId, date: examDate, mode, sections: Object.values(sections), purpose, finished,
  }), [entryId, examDate, mode, purpose, sections]);

  const save = useCallback(async () => {
    try {
      await recorder.flush();
      setNotice(null);
    } catch {
      setNotice('Não foi possível guardar agora. O que você marcou continua na tela; o Brisa tenta de novo a cada mudança e ao sair.');
    }
  }, [recorder]);

  // Cada mudança vira uma versão nova do mesmo exame, gravada logo em seguida e sem pedir senha.
  const started = useRef(false);
  // Uma mudança feita enquanto "Concluir" grava não pode devolver o exame ao estado de rascunho.
  const finishing = useRef(false);
  useEffect(() => {
    if (!canRecord) return;
    const draft = draftEntry(finishing.current);
    if (!started.current && !draft.sections.length && !draft.purpose && !review) return;
    if (!started.current) vault.protectScreen();
    started.current = true;
    recorder.update(draft, review);
    const timer = setTimeout(() => void save(), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [canRecord, draftEntry, recorder, review, save, vault]);

  useEffect(() => {
    const leaving = AppState.addEventListener('change', (state) => { if (state !== 'active') void save(); });
    return () => {
      leaving.remove();
      void recorder.flush().catch(() => undefined);
    };
  }, [recorder, save]);

  const reviewPurpose = async () => {
    setNotice(null);
    try {
      if (!await vault.unlock()) setNotice('O propósito anterior continua guardado. Você pode seguir com o exame.');
    } catch {
      setNotice('O propósito anterior continua guardado. Você pode seguir com o exame.');
    }
  };

  const updateSection = (sourceId: string, change: (draft: ExamSectionDraft) => ExamSectionDraft) =>
    setSections((previous) => ({ ...previous, [sourceId]: change(previous[sourceId] ?? emptySection(sourceId)) }));

  const daily = mode === 'daily';
  const title = daily ? 'Exame diário' : 'Exame para a confissão';
  const steps = daily ? dailySteps : confessionSteps;
  // Nas Completas, o Confiteor vem logo depois do exame e ocupa o lugar do ato de contrição.
  const last = officeDate ? steps.length + 1 : steps.length + 2;
  const step = steps[position - 2];
  const action = nextButtonTitle(steps, position, last);
  const progressWidth = ((position + 1) * 100 / (last + 1) + '%') as DimensionValue;

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    const animate = motionReady && !reduced;
    opacity.setValue(animate ? 0.72 : 1);
    if (!animate) return;
    const transition = Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true });
    transition.start();
    return () => transition.stop();
  }, [position, motionReady, reduced, opacity]);

  const goBack = () => {
    setFinishFailed(false);
    if (position > first) setPosition(position - 1);
    else if (router.canGoBack()) router.back();
    else if (officeDate) router.replace({ pathname: '/breviario/hora', params: { data: officeDate, hora: '7' } });
    else router.replace(daily ? '/' : confessionOrigin);
  };

  // O botão Voltar do Android retrocede uma etapa, como a seta do cabeçalho.
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (position <= first) return false;
      setFinishFailed(false);
      setPosition(position - 1);
      return true;
    });
    return () => listener.remove();
  }, [first, position]));

  const finish = () => {
    if (officeDate) {
      router.dismissTo({ pathname: '/breviario/hora', params: { data: officeDate, hora: '7', retomar: 'confiteor' } });
    } else setCompleted(true);
  };

  const advance = async () => {
    if (position !== last) {
      void save();
      setPosition(position + 1);
      return;
    }
    if (!canRecord) {
      finish();
      return;
    }
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    setFinishFailed(false);
    try {
      finishing.current = true;
      const entry = draftEntry(true);
      recorder.update(entry, review);
      await recorder.flush();
      if (daily) {
        // Só as datas ficam fora do conteúdo cifrado. Uma falha aqui não invalida o exame guardado.
        await updateExamStatus((status) => ({
          lastDaily: examDate,
          purposeFrom: entry.purpose ? examDate : review ? null : status.purposeFrom,
        })).catch(() => undefined);
      }
      setRecorded(true);
      finish();
    } catch {
      finishing.current = false;
      setFinishFailed(true);
      setNotice('Não foi possível guardar o exame. O que você marcou continua na tela.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const renderQuestions = (source: ExamSource) => {
    const draft = sections[source.id] ?? emptySection(source.id);
    return questionsForExam(source, profile).map((question) => {
      const selected = draft.marks.includes(question.id);
      const questionText = <Text style={[styles.question, { fontSize: 16 * fontScale, lineHeight: 23 * fontScale }]}>{question.text}</Text>;
      return (
        <View key={question.id} style={styles.questionRow}>
          {canRecord ? (
            <Pressable
              accessibilityRole="checkbox" accessibilityLabel={question.text} accessibilityState={{ checked: selected }} aria-checked={selected}
              onPress={() => updateSection(source.id, (current) => ({
                ...current, marks: current.marks.includes(question.id)
                  ? current.marks.filter((id) => id !== question.id) : [...current.marks, question.id],
              }))}
              style={[styles.questionChoice, selected && styles.selected]}
            >
              {questionText}
              <Feather name={selected ? 'check-square' : 'square'} size={20} color={selected ? colors.accent : colors.textMuted} />
            </Pressable>
          ) : questionText}
          {question.grave && <Text style={[styles.grave, { color: graveColor }]}>Matéria grave</Text>}
          {question.hint?.show === 'always' && <Text style={styles.secondary}>{question.hint.text}</Text>}
          {source.type === 'confession' && question.hint?.show === 'checked' && (
            canRecord ? selected && <Text style={styles.secondary}>{question.hint.text}</Text>
              : <ConfessionGuidance text={question.hint.text} styles={styles} />
          )}
        </View>
      );
    });
  };

  const renderRelatedQuestions = (source: ExamSource) => {
    if (!canRecord || !source.rootId) return null;
    const related = questionsByRoot[source.rootId]?.filter(({ key }) => relatedQuestions.has(key)) ?? [];
    return related.length ? (
      <View style={styles.rootQuestions}>
        <Text style={styles.sectionTitle}>Faltas relacionadas</Text>
        {related.map(({ key, text }) => <Text key={key} style={styles.secondary}>{text}</Text>)}
      </View>
    ) : null;
  };

  const renderNote = (sourceId: string) => {
    if (!canRecord) return null;
    const draft = sections[sourceId] ?? emptySection(sourceId);
    return (
      <View style={styles.rootQuestions}>
        <TextInput
          accessibilityLabel="Anotação opcional" placeholder="Anotação opcional" placeholderTextColor={colors.textMuted}
          value={draft.note} onChangeText={(note) => updateSection(sourceId, (current) => ({ ...current, note }))}
          multiline autoCorrect={false} spellCheck={false} autoComplete="off" maxLength={EXAM_NOTE_LIMIT} style={styles.input}
        />
        {daily && <Pressable
          accessibilityRole="checkbox" accessibilityLabel="Levar esta seção para a confissão" accessibilityState={{ checked: draft.forConfession }} aria-checked={draft.forConfession}
          onPress={() => updateSection(sourceId, (current) => ({ ...current, forConfession: !current.forConfession }))}
          style={[styles.questionChoice, draft.forConfession && styles.selected]}
        >
          <Text style={styles.question}>Levar esta seção para a confissão</Text>
          <Feather name={draft.forConfession ? 'check-square' : 'square'} size={20} color={draft.forConfession ? colors.accent : colors.textMuted} />
        </Pressable>}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.screen}>
      <LinearGradient
        colors={paper ? [colors.background, colors.backgroundAlt] : [colors.background, colors.cardSoft, colors.background]}
        locations={paper ? [0, 1] : [0, 0.4, 1]}
        start={{ x: 0.08, y: 0.18 }}
        end={{ x: 0.92, y: 0.92 }}
        style={StyleSheet.absoluteFill}
      />
      <KeyboardAvoidingView behavior="padding" style={styles.frame}>
        <Header title={title} onBack={goBack} />
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Progresso do exame"
          aria-valuemin={0}
          aria-valuemax={last + 1}
          aria-valuenow={position + 1}
          style={styles.track}
        >
          <View style={[styles.progress, { width: progressWidth }]} />
        </View>

        <Animated.ScrollView
          testID="brisa-exam-body"
          ref={scroll}
          style={[styles.scroll, { opacity }]}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {!canRecord && position === first && (
            <Text style={styles.preview}>Exame só para leitura neste aparelho. {unavailableMessage}</Text>
          )}
          {canRecord && preferencesReady && !profile && position === first && (
            <Pressable accessibilityRole="button" onPress={() => router.push('/preferencias/estilo-de-vida')} style={styles.guidanceButton}>
              <Text style={styles.virtue}>Informar o estilo de vida para incluir as perguntas próprias do seu estado</Text>
            </Pressable>
          )}
          {position === 0 && (
            <>
              <Text accessibilityRole="header" style={styles.title}>Oração inicial</Text>
              <Text style={styles.secondary}>{daily ? 'Um olhar sincero sobre o dia.' : 'Reveja sua vida desde a última confissão.'}</Text>
              {canRecord && <Text style={styles.preview}>
                O que você marcar é guardado sozinho neste aparelho. A senha só é pedida para ler depois.
              </Text>}
              <View style={styles.readingCard}><ReadingText prayer>{openingPrayer}</ReadingText></View>
            </>
          )}

          {position === 1 && (
            <>
              <Text accessibilityRole="header" style={styles.title}>Gratidão</Text>
              <Text style={styles.secondary}>Reconheça a graça recebida e olhe sua vida à luz da eternidade.</Text>
              <View style={styles.readingCard}>
                <ReadingText>{heavenReflectionIntro}</ReadingText>
                <View style={styles.divider} />
                <Text style={[styles.gratitudeQuestion, { fontSize: 17 * fontScale, lineHeight: 26 * fontScale }]}>
                  {gratitudeReflections[0]}
                </Text>
              </View>
              {daily && canRecord && !pendingPurpose && !generation && purposeFrom !== null && purposeFrom < examDate && (
                <Button title="Rever propósito anterior" variant="secondary" onPress={() => void reviewPurpose()}
                  disabled={status === 'authenticating' || status === 'suspended'} />
              )}
              {pendingPurpose && (
                <View style={styles.readingCard}>
                  <Text style={styles.sectionTitle}>Como foi o seu propósito?</Text>
                  <Text style={styles.question}>{pendingPurpose.text}</Text>
                  <View style={styles.options}>{purposeOptions.map(({ value, label }) => (
                    <Pressable key={value} accessibilityRole="radio" accessibilityLabel={label} aria-checked={review?.value === value}
                      accessibilityState={{ checked: review?.value === value }}
                      onPress={() => setReview({ purposeId: pendingPurpose.id, value })}
                      style={[styles.questionChoice, review?.value === value && styles.selected]}>
                      <Text style={styles.question}>{label}</Text>
                      <Feather name={review?.value === value ? 'check-circle' : 'circle'} size={20} color={review?.value === value ? colors.accent : colors.textMuted} />
                    </Pressable>
                  ))}</View>
                </View>
              )}
            </>
          )}

          {step?.kind === 'source' && (
            <>
              {step.source.rootId && <Text style={styles.sectionLabel}>Pecados capitais</Text>}
              <Text accessibilityRole="header" style={styles.title}>{step.source.title}</Text>
              {!step.source.rootId && <Text style={styles.subtitle}>{step.source.subtitle}</Text>}
              <Text style={styles.secondary}>{step.source.explanation}</Text>
              {step.source.rootId ? (
                <Text style={styles.virtue}>{step.source.subtitle.replace(': ', ' · ')}</Text>
              ) : (
                <Text style={styles.virtue}><Text style={styles.strong}>Virtudes</Text>{' · '}{step.source.virtue}</Text>
              )}
              <Text accessibilityRole="header" style={styles.sectionTitle}>{step.source.rootId ? 'Motivações e disposições' : 'Perguntas'}</Text>
              {renderRelatedQuestions(step.source)}
              {renderQuestions(step.source)}
              {renderNote(step.source.id)}
            </>
          )}

          {step?.kind === 'roots' && (
            <>
              <Text accessibilityRole="header" style={styles.title}>Raízes</Text>
              <ReadingText>Examine as motivações de cada raiz.</ReadingText>
              <View>
                {capitalSinExam.map((source) => {
                  const open = Boolean(expanded[source.id]);
                  return (
                    <View key={source.id} style={styles.root}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={source.title + ', ' + source.virtue}
                        accessibilityState={{ expanded: open }}
                        aria-expanded={open}
                        onPress={() => setExpanded((previous) => ({ ...previous, [source.id]: !previous[source.id] }))}
                        style={styles.rootRow}
                      >
                        <View style={styles.rootCopy}>
                          <Text style={styles.rootTitle}>{source.title}</Text>
                          <Text style={styles.virtue}>{source.virtue}</Text>
                        </View>
                        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={22} color={colors.accent} />
                      </Pressable>
                      {open && (
                        <View style={styles.rootQuestions}>
                          <Text accessibilityRole="header" style={styles.sectionTitle}>Motivações e disposições</Text>
                          {renderRelatedQuestions(source)}
                          {renderQuestions(source)}
                          {renderNote(source.id)}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </>
          )}

          {!officeDate && position === last && (
            <>
              <Text accessibilityRole="header" style={styles.title}>Ato de contrição</Text>
              <View style={styles.readingCard}><ReadingText prayer>{contritionPrayer}</ReadingText></View>
              {daily && (
                <>
                  <Text accessibilityRole="header" style={styles.sectionTitle}>Propósito para os próximos dias</Text>
                  <Text style={styles.secondary}>Escolha um passo concreto.</Text>
                  {canRecord && (
                    <>
                      {commandmentExam.slice(0, 2).map((source) => (
                        <Button key={source.id} variant="secondary" title={source.howToImprove[0]}
                          onPress={() => setPurpose(source.howToImprove[0])} />
                      ))}
                      <TextInput accessibilityLabel="Propósito opcional" placeholder="Propósito opcional"
                        placeholderTextColor={colors.textMuted} value={purpose} onChangeText={setPurpose}
                        multiline autoCorrect={false} spellCheck={false} autoComplete="off" maxLength={EXAM_PURPOSE_LIMIT} style={styles.input} />
                    </>
                  )}
                </>
              )}
            </>
          )}
        </Animated.ScrollView>

        <View style={styles.footer}>
          {notice && <Text aria-live="polite" style={styles.secondary}>{notice}</Text>}
          {finishFailed && <Button title="Sair mesmo assim" variant="secondary" onPress={finish} disabled={busy} />}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action}
            onPress={() => void advance()}
            disabled={busy}
            accessibilityState={{ disabled: busy }}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <LinearGradient
              colors={paper ? [colors.cardSoft, '#D8C7DC'] : ['#50405F', '#70577F']}
              start={{ x: 0, y: 0.7 }}
              end={{ x: 1, y: 0.25 }}
              style={styles.actionFill}
            >
              <Text style={styles.actionLabel}>{action}</Text>
              <Feather name={position === last ? 'check' : 'arrow-right'} color={colors.accent} size={22} />
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
      <CompletionModal
        visible={completed}
        title={daily || recorded ? 'Exame concluído' : 'Leitura concluída'}
        message={recorded ? 'O que você marcou está guardado neste aparelho e vai aparecer na preparação para a confissão.' : 'Você chegou ao fim da leitura.'}
        primary={daily ? {
          label: 'Voltar ao início',
          onPress: () => router.dismissTo('/'),
        } : {
          label: confessionOrigin === '/confession' ? 'Voltar à preparação' : 'Voltar à aba Exame',
          onPress: () => router.dismissTo(confessionOrigin),
        }}
      />
    </SafeAreaView>
  );
}

function ConfessionGuidance({ text, styles }: { text: string; styles: ReturnType<typeof makeStyles> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        aria-expanded={open}
        onPress={() => setOpen((visible) => !visible)}
        style={styles.guidanceButton}
      >
        <Text style={styles.virtue}>{open ? 'Ocultar orientação' : 'Ver orientação'}</Text>
      </Pressable>
      {open && <Text style={styles.secondary}>{text}</Text>}
    </>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  frame: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  track: { height: 5, borderRadius: 4, backgroundColor: colors.cardBorder, marginVertical: 12, marginHorizontal: 20, overflow: 'hidden' },
  progress: { height: '100%', borderRadius: 4, backgroundColor: colors.accent },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 9, gap: 12 },
  title: { fontSize: 28, fontFamily: typography.bold, color: colors.textPrimary },
  subtitle: { fontSize: 18, fontFamily: typography.semibold, color: colors.textPrimary },
  secondary: { fontSize: 15, fontFamily: typography.interface, color: colors.textSecondary },
  preview: { fontSize: 13, fontFamily: typography.interface, color: colors.textMuted },
  strong: { fontFamily: typography.bold },
  readingCard: { gap: 14, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 18, backgroundColor: colors.cardSoft, padding: 18 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.purpleSoft },
  gratitudeQuestion: { fontFamily: typography.readingHeading, color: colors.textPrimary },
  virtue: { color: colors.accent, fontFamily: typography.interface, fontSize: 14 },
  sectionTitle: { color: colors.textPrimary, fontFamily: typography.bold, fontSize: 18 },
  questionRow: { gap: 5, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.cardBorder },
  question: { color: colors.textPrimary, fontFamily: typography.interface, flexShrink: 1 },
  questionChoice: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: colors.cardBorder },
  selected: { backgroundColor: colors.cardSoft, borderColor: colors.purpleSoft },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { minHeight: 85, textAlignVertical: 'top', borderWidth: 1, borderRadius: 12, borderColor: colors.cardBorder, padding: 12,
    color: colors.textPrimary, backgroundColor: colors.card, fontFamily: typography.interface },
  grave: { fontFamily: typography.semibold, fontSize: 14 },
  sectionLabel: { color: colors.purpleSoft, fontFamily: typography.semibold, fontSize: 15 },
  guidanceButton: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  root: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.cardBorder },
  rootRow: { minHeight: 56, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rootCopy: { flex: 1, gap: 2 },
  rootTitle: { color: colors.textPrimary, fontFamily: typography.semibold, fontSize: 18 },
  rootQuestions: { gap: 9, paddingHorizontal: 9, paddingBottom: 10 },
  footer: { gap: 8, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.background },
  action: { borderRadius: 16, overflow: 'hidden' },
  pressed: { opacity: 0.75 },
  actionFill: { minHeight: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 9, paddingHorizontal: 15 },
  actionLabel: { flex: 1, color: colors.textPrimary, fontFamily: typography.bold, fontSize: 16 },
});
