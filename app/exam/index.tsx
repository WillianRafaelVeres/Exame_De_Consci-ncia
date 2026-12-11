import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';
import {
  View,
  Animated,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { theme } from '../../src/constants/theme';
import { Button } from '../../src/components/Button';
import { CompletionModal } from '../../src/components/CompletionModal';
import { ReadingText } from '../../src/components/ReadingText';
import { typography } from '../../src/constants/typography';
import { useBrisaColors } from '../../src/services/brisaPreferences';
import { useBreviarioPrefs } from '../../src/breviario/ui/prefs';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';
import {
  CapitalSinId,
  ExamQuestion,
  ExamSource,
  capitalSinExam,
  capitalSinTitle,
  fullExamContent,
  gratitudeReflections,
  heavenReflectionIntro,
  questionKey,
  questionRecordText,
  questionsByRoot,
} from '../../src/data/examContent';
import { upsertExam } from '../../src/db/queries/exams';
import { countActiveSins, createSin, decrementSin, getSin } from '../../src/db/queries/sins';
import { getLastConfession } from '../../src/db/queries/confessions';
import { ExamProfile, Sin, SinSourceType } from '../../src/types';
import { formatRelative, todayISO } from '../../src/utils/date';
import { useDatabase } from '../../src/hooks/useDatabase';
import { SIN_SOURCE_GROUP_LABEL } from '../../src/constants/sinSources';
import {
  appliesToProfile,
  getExamProfile,
} from '../../src/services/examProfile';
import {
  ExamPurpose,
  PURPOSE_REVIEW_OPTIONS,
  PurposeReview,
  addPurpose,
  getLastUnfinishedPurpose,
  getPendingPurpose,
  reviewPurpose,
} from '../../src/services/examPurpose';

type Stage = 'opening' | 'gratitude' | 'content' | 'contrition';

/**
 * daily: exame rápido do dia (mandamentos em resumo, omissões e raízes).
 * confession: exame completo, desde a última confissão, com preceitos da
 * Igreja e a revisão da última confissão.
 */
export type ExamMode = 'daily' | 'confession';

type ExamStep =
  | { kind: 'source'; id: string; source: ExamSource }
  | {
      kind: 'group';
      id: string;
      title: string;
      subtitle: string;
      sources: ExamSource[];
    };

interface NoteTarget {
  type: SinSourceType;
  id: string;
  title: string;
}

const openingPrayer = `Em nome do Pai, do Filho e do Espírito Santo. Amém.

Meu Senhor e meu Deus, eu creio que estais aqui presente, que me vedes, me ouvis e conheceis tudo o que se passa em minha alma.

Dai-me luz para reconhecer meus pecados, humildade para não me justificar, dor sincera por Vos ter ofendido e força para mudar de vida.

Espírito Santo, iluminai minha consciência.
Nossa Senhora, minha Mãe, ajudai-me a fazer este exame com verdade e confiança.
Santo Anjo da Guarda, ajudai-me a ver minha alma como Deus a vê.

Amém.`;

const contritionPrayer = `Senhor meu Jesus Cristo, Deus e homem verdadeiro, Criador e Redentor meu, por serdes Vós quem sois, sumamente bom e digno de ser amado sobre todas as coisas, pesa-me de todo o coração ter-Vos ofendido.

Pesa-me também por ter perdido o Céu e merecido o inferno, mas sobretudo porque pequei contra Vós, que sois tão bom e digno de todo amor.

Proponho firmemente, com o auxílio da Vossa graça, confessar-me, cumprir a penitência, evitar as ocasiões de pecado e emendar a minha vida.

Recebei, Senhor, o meu arrependimento. Dai-me um coração novo, humilde e fiel. Ajudai-me a combater meus pecados e a caminhar, dia após dia, para a santidade.

Amém.`;

function sourceSection(source: ExamSource): string {
  if (source.type === 'commandment') return 'Dez Mandamentos';
  return SIN_SOURCE_GROUP_LABEL[source.type];
}

/** Blocos que só entram no exame para a confissão. */
const CONFESSION_ONLY_TYPES: SinSourceType[] = ['church_precept', 'confession'];

/**
 * Monta o exame desta pessoa: tira as perguntas que não se aplicam ao seu
 * estado de vida e, no modo diário, os blocos próprios da confissão.
 * Os dez mandamentos aparecem sempre, nos dois modos.
 */
function buildExamSources(profile: ExamProfile, mode: ExamMode): ExamSource[] {
  return fullExamContent
    .filter((source) => mode === 'confession' || !CONFESSION_ONLY_TYPES.includes(source.type))
    .map((source) => ({
      ...source,
      questions: source.questions.filter((question) =>
        appliesToProfile(question.audience, profile)
      ),
    }))
    .filter((source) => source.questions.length > 0);
}

/**
 * Cada mandamento e cada bloco é uma tela, com todas as perguntas à vista.
 * Só no modo diário os pecados capitais ficam juntos na tela "Raízes".
 */
function buildSteps(sources: ExamSource[], mode: ExamMode): ExamStep[] {
  if (mode === 'confession') {
    return sources.map((source) => ({ kind: 'source', id: source.id, source }));
  }
  const capitals = sources.filter((source) => source.type === 'capital_sin');
  const others = sources.filter((source) => source.type !== 'capital_sin');
  return [
    ...others.map((source): ExamStep => ({ kind: 'source', id: source.id, source })),
    {
      kind: 'group',
      id: 'roots',
      title: 'Raízes',
      subtitle:
        'Veja de onde vieram as faltas deste exame e, se quiser, examine as motivações de cada raiz.',
      sources: capitals,
    },
  ];
}

function nextButtonTitle(steps: ExamStep[], index: number): string {
  const current = steps[index];
  const next = steps[index + 1];
  if (!next) return 'Ato de contrição';
  if (next.kind === 'group') return next.title;
  if (next.source.type === 'commandment') return 'Próximo mandamento';
  if (current.kind === 'group' || next.source.type !== current.source.type) {
    return sourceSection(next.source);
  }
  return 'Próximo';
}

function noteTargetFor(step: ExamStep): NoteTarget {
  if (step.kind === 'source') {
    return { type: step.source.type, id: step.source.id, title: step.source.title };
  }
  return { type: 'manual', id: `daily_${step.id}`, title: 'Anotação do exame' };
}

/** Perguntas de matéria grave, pela chave usada no exame. */
const graveQuestionKeys = new Set(
  fullExamContent.flatMap((source) =>
    source.questions
      .filter((question) => question.grave)
      .map((question) => questionKey(source.id, question.id))
  )
);

/** Para cada pergunta do exame, as raízes (pecados capitais) a que ela pertence. */
const rootsByQuestionKey: Record<string, CapitalSinId[]> = (() => {
  const map: Record<string, CapitalSinId[]> = {};
  for (const [root, items] of Object.entries(questionsByRoot) as [
    CapitalSinId,
    { key: string }[],
  ][]) {
    for (const item of items) (map[item.key] ??= []).push(root);
  }
  for (const source of capitalSinExam) {
    if (!source.rootId) continue;
    for (const question of source.questions) {
      (map[questionKey(source.id, question.id)] ??= []).push(source.rootId);
    }
  }
  return map;
})();

const MAX_PURPOSE_SUGGESTIONS = 4;

/**
 * Sugestões de propósito: primeiro manter um propósito não cumprido, depois
 * as dos pontos em que houve faltas e as da raiz mais presente. Sem faltas,
 * as do 1º mandamento.
 */
function purposeSuggestions(
  sources: ExamSource[],
  checked: Record<string, string>,
  topRoot: CapitalSinId | undefined,
  unfinished: ExamPurpose | null
): string[] {
  const withFaults = sources
    .map((source) => ({
      source,
      count: source.questions.filter((q) => checked[questionKey(source.id, q.id)]).length,
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count)
    .map((item) => item.source);
  const rootSource = capitalSinExam.find((source) => source.rootId === topRoot);
  const fromFaults = [
    ...withFaults.flatMap((source) => source.howToImprove.slice(0, 2)),
    ...(rootSource ? rootSource.howToImprove.slice(0, 2) : []),
  ];
  const pool = [
    ...(unfinished ? [unfinished.text] : []),
    ...(fromFaults.length ? fromFaults : fullExamContent[0].howToImprove),
  ];
  return Array.from(new Set(pool)).slice(0, MAX_PURPOSE_SUGGESTIONS);
}

export default function ExamScreen() {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const router = useRouter();
  const [{ fontScale }] = useBreviarioPrefs();
  const saving = useRef(false);
  const savedPurpose = useRef<string | null>(null);
  const [savingCompletion, setSavingCompletion] = useState(false);
  const [completion, setCompletion] = useState<{ hasNotes: boolean } | null>(null);
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: ExamMode = params.mode === 'confession' ? 'confession' : 'daily';
  const { refreshAppState } = useDatabase();
  const [stage, setStage] = useState<Stage>('opening');
  const [stepIndex, setStepIndex] = useState(0);
  const { ready: motionReady, reduced } = useReducedMotion();
  const scroll = useRef<ScrollView>(null);
  const pageOpacity = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    const animate = motionReady && !reduced;
    pageOpacity.setValue(animate ? 0.72 : 1);
    if (!animate) return;
    const transition = Animated.timing(pageOpacity, { toValue: 1, duration: 180, useNativeDriver: true });
    transition.start();
    return () => transition.stop();
  }, [stage, stepIndex, motionReady, reduced, pageOpacity]);
  const [freeText, setFreeText] = useState('');
  const [recordsByTarget, setRecordsByTarget] = useState<Record<string, Sin[]>>({});
  const [checkedRecords, setCheckedRecords] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [sessionId] = useState(() => `${todayISO()}_${Date.now()}`);
  const [sources, setSources] = useState<ExamSource[] | null>(null);
  const [lastConfessionDate, setLastConfessionDate] = useState<string | null>(null);
  const [pendingPurpose, setPendingPurpose] = useState<ExamPurpose | null>(null);
  const [pendingReview, setPendingReview] = useState<PurposeReview | null>(null);
  const [unfinishedPurpose, setUnfinishedPurpose] = useState<ExamPurpose | null>(null);
  const [chosenPurpose, setChosenPurpose] = useState<string | null>(null);
  const [customPurpose, setCustomPurpose] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      getExamProfile(),
      getLastConfession(),
      getPendingPurpose(),
      getLastUnfinishedPurpose(),
    ]).then(([profile, lastConfession, pending, unfinished]) => {
      if (!active) return;
      setSources(buildExamSources(profile, mode));
      setLastConfessionDate(lastConfession?.date ?? null);
      setPendingPurpose(pending);
      setUnfinishedPurpose(unfinished);
    });
    return () => {
      active = false;
    };
  }, [mode]);

  const steps = useMemo(() => buildSteps(sources ?? [], mode), [sources, mode]);

  const reflection = useMemo(
    () => gratitudeReflections[Math.floor(Math.random() * gratitudeReflections.length)],
    []
  );

  const currentStepData = steps[stepIndex];
  const totalSteps = steps.length + 3;
  const currentStep = useMemo(() => {
    if (stage === 'opening') return 1;
    if (stage === 'gratitude') return 2;
    if (stage === 'content') return stepIndex + 3;
    return totalSteps;
  }, [stepIndex, stage, totalSteps]);
  const progress = currentStep / totalSteps;
  const noteTarget = currentStepData ? noteTargetFor(currentStepData) : null;
  const currentRecords = noteTarget ? recordsByTarget[noteTarget.id] ?? [] : [];

  const rootSummary = useMemo(() => {
    const counts: Partial<Record<CapitalSinId, number>> = {};
    for (const key of Object.keys(checkedRecords)) {
      for (const root of rootsByQuestionKey[key] ?? []) {
        counts[root] = (counts[root] ?? 0) + 1;
      }
    }
    return (Object.entries(counts) as [CapitalSinId, number][])
      .sort((a, b) => b[1] - a[1])
      .map(([root, count]) => ({ root, title: capitalSinTitle(root), count }));
  }, [checkedRecords]);

  const hasGraveMarked = Object.keys(checkedRecords).some((key) =>
    graveQuestionKeys.has(key)
  );

  /** Propósito anterior que não foi cumprido por inteiro, para oferecer manter. */
  const purposeToKeep =
    pendingPurpose && (pendingReview === 'partly' || pendingReview === 'missed')
      ? pendingPurpose
      : pendingPurpose
      ? null
      : unfinishedPurpose;

  const suggestions = useMemo(
    () =>
      purposeSuggestions(sources ?? [], checkedRecords, rootSummary[0]?.root, purposeToKeep),
    [sources, checkedRecords, rootSummary, purposeToKeep]
  );

  const handleReviewPurpose = async (review: PurposeReview) => {
    if (!pendingPurpose) return;
    setPendingReview(review);
    await reviewPurpose(pendingPurpose.id, review);
  };

  const purposeToSave = chosenPurpose === 'custom' ? customPurpose.trim() : chosenPurpose;

  const markedForRoot = (root: CapitalSinId) =>
    (questionsByRoot[root] ?? []).filter((item) => checkedRecords[item.key]);

  const checkedCount = (source: ExamSource) =>
    source.questions.filter((question) => checkedRecords[questionKey(source.id, question.id)])
      .length;

  const addRecordToState = (targetId: string, record: Sin) => {
    setRecordsByTarget((prev) => ({
      ...prev,
      [targetId]: [
        ...(prev[targetId] ?? []).filter((item) => item.id !== record.id),
        record,
      ],
    }));
  };

  const removeRecordFromState = (recordId: string) => {
    setRecordsByTarget((prev) => {
      const next: Record<string, Sin[]> = {};
      for (const [targetId, records] of Object.entries(prev)) {
        next[targetId] = records.filter((record) => record.id !== recordId);
      }
      return next;
    });
  };

  const handleToggleQuestion = useCallback(
    async (source: ExamSource, question: ExamQuestion) => {
      const key = questionKey(source.id, question.id);
      const existingId = checkedRecords[key];

      if (existingId) {
        await decrementSin(existingId);
        setCheckedRecords((prev) => {
          const next = { ...prev };
          delete next[key];
          return next;
        });
        removeRecordFromState(existingId);
        await refreshAppState();
        return;
      }

      const generatedId = `auto_${sessionId}_${source.id}_${question.id}`;
      const id = await createSin({
        id: generatedId,
        date: todayISO(),
        sourceType: source.type,
        sourceId: source.id,
        sourceTitle: source.title,
        text: questionRecordText(question.text),
        fromQuestion: true,
        needsConfession: true,
      });

      const record = await getSin(id);
      if (record) {
        addRecordToState(source.id, record);
      }
      setCheckedRecords((prev) => ({ ...prev, [key]: id }));
      await refreshAppState();
    },
    [checkedRecords, refreshAppState, sessionId]
  );

  const handleAddFreeNote = async () => {
    const text = freeText.trim();
    if (!noteTarget || !text) return;

    const id = await createSin({
      date: todayISO(),
      sourceType: noteTarget.type,
      sourceId: noteTarget.id,
      sourceTitle: noteTarget.title,
      text,
      fromQuestion: false,
      needsConfession: true,
    });

    const record = await getSin(id);
    if (record) {
      addRecordToState(noteTarget.id, record);
    }
    setFreeText('');
    await refreshAppState();
  };

  const handleDeleteRecord = async (record: Sin) => {
    await decrementSin(record.id);
    removeRecordFromState(record.id);
    setCheckedRecords((prev) => {
      const next = { ...prev };
      for (const [key, id] of Object.entries(next)) {
        if (id === record.id) delete next[key];
      }
      return next;
    });
    await refreshAppState();
  };

  const handleNext = () => {
    setFreeText('');
    if (stepIndex < steps.length - 1) {
      setStepIndex((prev) => prev + 1);
      return;
    }
    setStage('contrition');
  };

  const handleComplete = async () => {
    if (saving.current || completion) return;
    saving.current = true;
    setSavingCompletion(true);
    try {
      const hasNotes = mode === 'confession' && await countActiveSins() > 0;
      if (purposeToSave && savedPurpose.current !== purposeToSave) {
        await addPurpose(purposeToSave);
        savedPurpose.current = purposeToSave;
      }
      await upsertExam(todayISO(), { stepReached: totalSteps, completed: true, notes: null });
      await refreshAppState();
      setCompletion({ hasNotes });
    } catch {
      Alert.alert('Não foi possível concluir o exame', 'Tente novamente.');
    } finally {
      saving.current = false;
      setSavingCompletion(false);
    }
  };

  const handleClose = () => {
    if (saving.current) return;
    Alert.alert('Sair do exame', 'Deseja sair agora?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', onPress: () => router.back() },
    ]);
  };

  const renderQuestions = (source: ExamSource) =>
    source.questions.map((question) => {
      const checked = Boolean(checkedRecords[questionKey(source.id, question.id)]);
      return (
        <TouchableOpacity
          key={question.id}
          style={[styles.questionRow, checked && styles.questionRowChecked]}
          activeOpacity={0.75}
          onPress={() => handleToggleQuestion(source, question)}
        >
          <View style={[styles.checkBox, checked && styles.checkBoxActive]}>
            {checked && <Feather name="check" size={14} color={colors.background} />}
          </View>
          <View style={styles.questionBody}>
            <Text style={[styles.questionText, { fontSize: 16 * fontScale, lineHeight: 23 * fontScale }, checked && styles.questionTextChecked]}>
              {question.text}
            </Text>
            {question.grave && <Text style={styles.graveTag}>Matéria grave</Text>}
            {question.hint && (question.hint.show === 'always' || checked) && (
              <Text style={styles.questionHint}>{question.hint.text}</Text>
            )}
          </View>
        </TouchableOpacity>
      );
    });

  const renderRootCard = (root: CapitalSinId) => {
    const marked = markedForRoot(root);
    return (
      <View style={styles.rootCard}>
        <Text style={styles.rootCardTitle}>Faltas deste exame que nascem desta raiz</Text>
        {marked.length > 0 ? (
          marked.map((item) => (
            <Text key={item.key} style={styles.rootCardItem}>
              • {questionRecordText(item.text)}
            </Text>
          ))
        ) : (
          <Text style={styles.rootCardEmpty}>
            Nenhuma falta marcada está ligada a esta raiz.
          </Text>
        )}
      </View>
    );
  };

  const renderGroupRow = (source: ExamSource) => {
    const isOpen = Boolean(expanded[source.id]);
    const count = checkedCount(source) + (source.rootId ? markedForRoot(source.rootId).length : 0);
    return (
      <View key={source.id} style={[styles.groupRow, isOpen && styles.groupRowOpen]}>
        <TouchableOpacity
          style={styles.groupHeader}
          activeOpacity={0.75}
          onPress={() => setExpanded((prev) => ({ ...prev, [source.id]: !prev[source.id] }))}
        >
          <View style={styles.groupHeaderText}>
            <Text style={styles.groupTitle}>{source.title}</Text>
            <Text style={styles.groupSummary}>{source.subtitle}</Text>
          </View>
          {count > 0 && (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{count}</Text>
            </View>
          )}
          <Feather
            name={isOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
          />
        </TouchableOpacity>
        {isOpen && (
          <View style={styles.groupBody}>
            {source.rootId ? (
              <>
                {renderRootCard(source.rootId)}
                <Text style={styles.sectionTitle}>Motivações e disposições</Text>
              </>
            ) : null}
            {renderQuestions(source)}
          </View>
        )}
      </View>
    );
  };

  const actions = {
    opening: { title: 'Começar', onPress: () => setStage('gratitude') },
    gratitude: { title: 'Continuar', onPress: () => setStage('content'), disabled: !sources },
    content: { title: nextButtonTitle(steps, stepIndex), onPress: handleNext, disabled: !currentStepData },
    contrition: { title: 'Concluir exame', onPress: handleComplete, loading: savingCompletion },
  };

  const openingSubtitle =
    mode === 'confession'
      ? `Preparação para a confissão: examine todo o período desde a última confissão${
          lastConfessionDate ? ` (${formatRelative(lastConfessionDate)})` : ''
        }.`
      : 'Exame diário: um olhar sincero sobre o dia, mandamento por mandamento.';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Voltar"
          onPress={handleClose}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Feather name="arrow-left" size={22} color={colors.textMuted} />
        </TouchableOpacity>
        <Text style={styles.stepCounter}>
          {currentStep} / {totalSteps}
        </Text>
        <View style={{ width: 22 }} />
      </View>

      <View style={styles.progressBarContainer}>
        <View style={[styles.progressBar, { width: `${progress * 100}%` }]} />
      </View>

      <Animated.ScrollView
        ref={scroll}
        style={[styles.scroll, { opacity: pageOpacity }]}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {stage === 'opening' && (
          <View>
            <Text style={styles.stepTitle}>Oração inicial</Text>
            <Text style={styles.stepSubtitle}>{openingSubtitle}</Text>
            <ReadingText prayer style={styles.prayerText}>{openingPrayer}</ReadingText>
          </View>
        )}

        {stage === 'gratitude' && (
          <View>
            <Text style={styles.stepTitle}>Gratidão</Text>
            <Text style={styles.stepSubtitle}>
              Reconheça a graça recebida e olhe sua vida à luz da eternidade.
            </Text>
            {pendingPurpose && (
              <View style={styles.purposeCard}>
                <Text style={styles.rootCardTitle}>
                  Seu propósito ({formatRelative(pendingPurpose.date)})
                </Text>
                <Text style={styles.purposeText}>{pendingPurpose.text}</Text>
                {pendingReview ? (
                  <Text style={styles.purposeReply}>
                    {PURPOSE_REVIEW_OPTIONS.find((o) => o.value === pendingReview)?.reply}
                  </Text>
                ) : (
                  <>
                    <Text style={styles.purposeQuestion}>Como foi?</Text>
                    <View style={styles.reviewRow}>
                      {PURPOSE_REVIEW_OPTIONS.map((option) => (
                        <TouchableOpacity
                          key={option.value}
                          style={styles.reviewButton}
                          onPress={() => handleReviewPurpose(option.value)}
                          activeOpacity={0.75}
                        >
                          <Text style={styles.reviewButtonText}>{option.label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}
              </View>
            )}
            <View style={styles.reflectionCard}>
              <Feather name="sunrise" size={22} color={colors.accent} />
              <Text style={styles.reflectionBody}>{heavenReflectionIntro}</Text>
              <ReadingText style={styles.reflectionText}>{reflection}</ReadingText>
            </View>
          </View>
        )}

        {stage === 'content' && currentStepData && (
          <View>
            {currentStepData.kind === 'source' ? (
              <>
                <Text style={styles.sourceKind}>{sourceSection(currentStepData.source)}</Text>
                <Text style={styles.stepTitle}>{currentStepData.source.title}</Text>
                <Text style={styles.sourceSubtitle}>{currentStepData.source.subtitle}</Text>
                <Text style={styles.explanation}>{currentStepData.source.explanation}</Text>

                <View style={styles.virtueCard}>
                  <Text style={styles.virtueLabel}>Virtude</Text>
                  <Text style={styles.virtueText}>{currentStepData.source.virtue}</Text>
                </View>

                {currentStepData.source.rootId && renderRootCard(currentStepData.source.rootId)}

                <Text style={styles.sectionTitle}>
                  {currentStepData.source.rootId ? 'Motivações e disposições' : 'Perguntas'}
                </Text>
                {renderQuestions(currentStepData.source)}
              </>
            ) : (
              <>
                <Text style={styles.sourceKind}>Exame diário</Text>
                <Text style={styles.stepTitle}>{currentStepData.title}</Text>
                <Text style={styles.explanation}>{currentStepData.subtitle}</Text>
                {currentStepData.id === 'roots' && rootSummary.length > 0 && (
                  <View style={styles.rootCard}>
                    <Text style={styles.rootCardTitle}>Raízes mais presentes neste exame</Text>
                    <Text style={styles.rootCardItem}>
                      {rootSummary.map((item) => `${item.title} (${item.count})`).join(' · ')}
                    </Text>
                  </View>
                )}
                {currentStepData.sources.map(renderGroupRow)}
              </>
            )}

            <Text style={styles.sectionTitle}>Adicionar anotação</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="Escreva aqui sua anotação..."
              placeholderTextColor={colors.textMuted}
              value={freeText}
              onChangeText={setFreeText}
              multiline
              textAlignVertical="top"
            />
            <Button
              title="Adicionar anotação"
              variant="secondary"
              onPress={handleAddFreeNote}
              disabled={!freeText.trim()}
              style={styles.addNoteButton}
            />

            {currentRecords.length > 0 && (
              <View style={styles.currentNotesCard}>
                <Text style={styles.currentNotesTitle}>Anotações desta etapa</Text>
                {currentRecords.map((record) => (
                  <View key={record.id} style={styles.currentNoteRow}>
                    <Text style={styles.currentNoteText}>
                      {record.text}
                      {record.count > 1 ? `  x${record.count}` : ''}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleDeleteRecord(record)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Feather name="trash-2" size={16} color={colors.error} />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

          </View>
        )}

        {stage === 'contrition' && (
          <View>
            <Text style={styles.stepTitle}>Ato de contrição</Text>
            {rootSummary.length > 0 && (
              <View style={styles.rootCard}>
                <Text style={styles.rootCardTitle}>Raízes mais presentes neste exame</Text>
                <Text style={styles.rootCardItem}>
                  {rootSummary.map((item) => `${item.title} (${item.count})`).join(' · ')}
                </Text>
              </View>
            )}
            {hasGraveMarked && (
              <View style={styles.graveCard}>
                <Text style={styles.graveCardTitle}>Procure a confissão</Text>
                <Text style={styles.rootCardItem}>
                  Você marcou faltas em matéria grave. Se houve pleno conhecimento e
                  consentimento deliberado, confesse-se antes de comungar. Até lá,
                  faça um ato de contrição sincero e confie na misericórdia de Deus.
                </Text>
              </View>
            )}
            <ReadingText prayer style={styles.prayerText}>{contritionPrayer}</ReadingText>

            <Text style={styles.sectionTitle}>Propósito para os próximos dias</Text>
            <Text style={styles.explanation}>
              Escolha um passo concreto. No próximo exame você poderá dizer como foi.
            </Text>
            {[...suggestions, 'custom'].map((option) => {
              const active = chosenPurpose === option;
              const label =
                option === 'custom'
                  ? 'Escrever o meu propósito'
                  : option === purposeToKeep?.text
                  ? `Manter: ${option}`
                  : option;
              return (
                <TouchableOpacity
                  key={option}
                  style={[styles.questionRow, active && styles.purposeOptionActive]}
                  onPress={() => setChosenPurpose(active ? null : option)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.radioCircle, active && styles.radioCircleActive]}>
                    {active && <View style={styles.radioDot} />}
                  </View>
                  <Text style={[styles.questionText, active && styles.questionTextChecked]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {chosenPurpose === 'custom' && (
              <TextInput
                style={styles.noteInput}
                placeholder="Meu propósito é..."
                placeholderTextColor={colors.textMuted}
                value={customPurpose}
                onChangeText={setCustomPurpose}
                multiline
                textAlignVertical="top"
              />
            )}

          </View>
        )}
      </Animated.ScrollView>
      <View style={styles.footer}>
        <Button {...actions[stage]} />
      </View>
      <CompletionModal
        visible={completion !== null}
        title="Exame concluído"
        message={completion?.hasNotes ? 'Você pode consultar suas anotações para a confissão no Cofre.' : mode === 'daily' ? 'O exame de hoje foi registrado.' : 'Seu exame foi registrado.'}
        primary={{ label: 'Voltar ao início', onPress: () => router.dismissTo('/') }}
        secondary={completion?.hasNotes ? { label: 'Ver anotações', onPress: () => router.replace('/(tabs)/sins') } : undefined}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  purposeCard: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.accent + '66',
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  purposeText: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    lineHeight: 22,
  },
  purposeQuestion: {
    color: colors.textSecondary,
    fontSize: theme.fontSize.sm,
    marginTop: theme.spacing.xs,
  },
  purposeReply: {
    color: colors.accent,
    fontSize: theme.fontSize.sm,
    fontStyle: 'italic',
    marginTop: theme.spacing.xs,
  },
  reviewRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  reviewButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    backgroundColor: colors.background,
  },
  reviewButtonText: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  purposeOptionActive: {
    borderColor: colors.accent,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: { borderColor: colors.accent },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
  },
  groupRow: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginBottom: theme.spacing.sm,
  },
  groupRowOpen: {
    borderColor: colors.accent + '44',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
  },
  groupHeaderText: {
    flex: 1,
    gap: 2,
  },
  groupTitle: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },
  groupSummary: {
    color: colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 19,
  },
  groupBody: {
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.xs,
  },
  countBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: colors.warning,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadgeText: {
    color: colors.background,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  stepCounter: {
    fontSize: theme.fontSize.sm,
    color: colors.textMuted,
  },
  progressBarContainer: {
    height: 3,
    backgroundColor: colors.cardBorder,
    marginHorizontal: theme.spacing.md,
    borderRadius: 2,
    marginBottom: theme.spacing.md,
    overflow: 'hidden',
  },
  progressBar: {
    height: 3,
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  scroll: { flex: 1 },
  scrollContent: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  stepTitle: {
    fontFamily: typography.bold,
    fontSize: theme.fontSize.xl,
    color: colors.textPrimary,
    fontWeight: '700',
    marginBottom: theme.spacing.xs,
    lineHeight: 32,
  },
  stepSubtitle: {
    fontSize: theme.fontSize.sm,
    color: colors.textMuted,
    marginBottom: theme.spacing.lg,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  prayerText: {
    fontSize: 18,
    color: colors.textSecondary,
    lineHeight: 30,
    marginBottom: theme.spacing.xl,
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  reflectionCard: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    padding: theme.spacing.lg,
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  reflectionText: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.lg,
    lineHeight: 28,
    fontWeight: '600',
  },
  reflectionBody: {
    color: colors.textSecondary,
    fontSize: theme.fontSize.md,
    lineHeight: 24,
  },
  sourceKind: {
    color: colors.accent,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: theme.spacing.sm,
  },
  sourceSubtitle: {
    color: colors.textSecondary,
    fontSize: theme.fontSize.md,
    lineHeight: 22,
    marginBottom: theme.spacing.sm,
    fontWeight: '600',
  },
  explanation: {
    color: colors.textMuted,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginBottom: theme.spacing.md,
  },
  virtueCard: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    marginBottom: theme.spacing.md,
  },
  virtueLabel: {
    color: colors.textMuted,
    fontSize: theme.fontSize.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 2,
  },
  virtueText: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '700',
  },
  rootCard: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: colors.warning + '44',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  rootCardTitle: {
    color: colors.textMuted,
    fontSize: theme.fontSize.xs,
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 2,
  },
  rootCardItem: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  rootCardEmpty: {
    color: colors.textMuted,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  sectionTitle: {
    fontSize: theme.fontSize.xs,
    color: colors.accent,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: theme.spacing.md,
    marginBottom: theme.spacing.sm,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: colors.card,
    borderRadius: theme.radius.sm,
    padding: theme.spacing.sm,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginBottom: theme.spacing.sm,
  },
  questionRowChecked: {
    backgroundColor: colors.warning + '12',
    borderColor: colors.warning + '66',
  },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxActive: {
    backgroundColor: colors.warning,
    borderColor: colors.warning,
  },
  questionBody: {
    flex: 1,
    gap: 4,
  },
  graveTag: {
    alignSelf: 'flex-start',
    color: colors.error,
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  questionHint: {
    color: colors.textMuted,
    fontSize: theme.fontSize.sm,
    lineHeight: 19,
    fontStyle: 'italic',
  },
  graveCard: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: colors.error + '66',
    marginBottom: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  graveCardTitle: {
    color: colors.error,
    fontSize: theme.fontSize.xs,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  questionText: {
    color: colors.textSecondary,
    fontSize: theme.fontSize.md,
    lineHeight: 22,
  },
  questionTextChecked: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  noteInput: {
    minHeight: 86,
    backgroundColor: colors.card,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    color: colors.textPrimary,
    padding: theme.spacing.md,
    fontSize: theme.fontSize.md,
    lineHeight: 22,
  },
  addNoteButton: {
    marginTop: theme.spacing.sm,
  },
  currentNotesCard: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  currentNotesTitle: {
    color: colors.accent,
    fontSize: theme.fontSize.sm,
    fontWeight: '800',
    marginBottom: theme.spacing.sm,
  },
  currentNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  currentNoteText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  footer: {
    width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.cardBorder,
  },
});
