import React, { useEffect, useMemo, useState, useRef } from 'react';
import {
  View,
  Animated,
  Text,
  StyleSheet,
  ScrollView,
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
  type ExamSource,
  fullExamContent,
  gratitudeReflections,
  heavenReflectionIntro,
} from '../../src/data/examContent';
import { SIN_SOURCE_GROUP_LABEL } from '../../src/constants/sinSources';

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

function buildExamSources(mode: ExamMode): ExamSource[] {
  return fullExamContent.filter(
    (source) => mode === 'confession' || (source.type !== 'church_precept' && source.type !== 'confession'),
  );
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
        'Examine as motivações de cada raiz.',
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

export default function ExamScreen() {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const router = useRouter();
  const [{ fontScale }] = useBreviarioPrefs();
  const [completion, setCompletion] = useState(false);
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode: ExamMode = params.mode === 'confession' ? 'confession' : 'daily';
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
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const steps = useMemo(() => buildSteps(buildExamSources(mode), mode), [mode]);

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
  const handleNext = () => {
    if (stepIndex < steps.length - 1) {
      setStepIndex((prev) => prev + 1);
      return;
    }
    setStage('contrition');
  };

  const handleClose = () => {
    Alert.alert('Sair do exame', 'Deseja sair agora?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', onPress: () => { if (router.canGoBack()) router.back(); else router.replace('/'); } },
    ]);
  };

  const renderQuestions = (source: ExamSource) =>
    source.questions.map((question) => (
      <View key={question.id} style={styles.questionRow}>
        <View style={styles.questionBody}>
          <Text style={[styles.questionText, { fontSize: 16 * fontScale, lineHeight: 23 * fontScale }]}>
            {question.text}
          </Text>
          {question.grave && <Text style={styles.graveTag}>Matéria grave</Text>}
          {question.hint?.show === 'always' && <Text style={styles.questionHint}>{question.hint.text}</Text>}
        </View>
      </View>
    ));

  const renderGroupRow = (source: ExamSource) => {
    const isOpen = Boolean(expanded[source.id]);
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
          <Feather
            name={isOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.textMuted}
          />
        </TouchableOpacity>
        {isOpen && (
          <View style={styles.groupBody}>
            {source.rootId && <Text style={styles.sectionTitle}>Motivações e disposições</Text>}
            {renderQuestions(source)}
          </View>
        )}
      </View>
    );
  };

  const actions = {
    opening: { title: 'Começar', onPress: () => setStage('gratitude') },
    gratitude: { title: 'Continuar', onPress: () => setStage('content') },
    content: { title: nextButtonTitle(steps, stepIndex), onPress: handleNext, disabled: !currentStepData },
    contrition: { title: 'Concluir leitura', onPress: () => setCompletion(true) },
  };

  const openingSubtitle = mode === 'confession'
    ? 'Preparação para a confissão: examine o período desde a última confissão.'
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
      >
        {stage === 'opening' && (
          <View>
            <Text style={styles.stepTitle}>Oração inicial</Text>
            <Text style={styles.stepSubtitle}>{openingSubtitle}</Text>
            <Text style={styles.stepSubtitle}>Prévia para reflexão pessoal. As respostas e a conclusão não são registradas.</Text>
            <ReadingText prayer style={styles.prayerText}>{openingPrayer}</ReadingText>
          </View>
        )}

        {stage === 'gratitude' && (
          <View>
            <Text style={styles.stepTitle}>Gratidão</Text>
            <Text style={styles.stepSubtitle}>
              Reconheça a graça recebida e olhe sua vida à luz da eternidade.
            </Text>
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
                {currentStepData.sources.map(renderGroupRow)}
              </>
            )}
          </View>
        )}

        {stage === 'contrition' && (
          <View>
            <Text style={styles.stepTitle}>Ato de contrição</Text>
            <ReadingText prayer style={styles.prayerText}>{contritionPrayer}</ReadingText>

          </View>
        )}
      </Animated.ScrollView>
      <View style={styles.footer}>
        <Button {...actions[stage]} />
      </View>
      <CompletionModal
        visible={completion}
        title="Leitura concluída"
        message="Você chegou ao fim do exame em modo de leitura."
        primary={{ label: 'Voltar ao início', onPress: () => router.dismissTo('/') }}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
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
  questionText: {
    color: colors.textSecondary,
    fontSize: theme.fontSize.md,
    lineHeight: 22,
  },
  footer: {
    width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.cardBorder,
  },
});
