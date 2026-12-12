import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type DimensionValue } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { CompletionModal } from '../../src/components/CompletionModal';
import { Header } from '../../src/components/Header';
import { ReadingText } from '../../src/components/ReadingText';
import { typography } from '../../src/constants/typography';
import { SIN_SOURCE_GROUP_LABEL } from '../../src/constants/sinSources';
import { useBrisaAppearance, useBrisaColors } from '../../src/services/brisaPreferences';
import { useBreviarioPrefs } from '../../src/breviario/ui/prefs';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';
import {
  type ExamSource,
  capitalSinExam,
  commandmentExam,
  fullExamContent,
  gratitudeReflections,
  heavenReflectionIntro,
  omissionExam,
} from '../../src/data/examContent';

type ExamMode = 'daily' | 'confession';
type ExamStep =
  | { kind: 'source'; source: ExamSource }
  | { kind: 'roots' };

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

const dailySteps: ExamStep[] = [
  ...[...commandmentExam, ...omissionExam].map((source): ExamStep => ({ kind: 'source', source })),
  { kind: 'roots' },
];

const confessionSteps: ExamStep[] = fullExamContent.map((source) => ({ kind: 'source', source }));

function nextButtonTitle(steps: ExamStep[], position: number): string {
  if (position === 0) return 'Começar';
  if (position === 1) return 'Continuar';
  if (position === steps.length + 2) return 'Concluir exame';

  const current = steps[position - 2];
  const next = steps[position - 1];
  if (!next) return 'Ato de contrição';
  if (next.kind === 'roots') return 'Raízes';
  if (next.source.type === 'commandment') return 'Próximo mandamento';
  if (current.kind !== 'source' || next.source.type !== current.source.type) {
    return SIN_SOURCE_GROUP_LABEL[next.source.type];
  }
  return 'Próximo';
}

export default function ExamScreen() {
  const { mode, completas } = useLocalSearchParams<{ mode?: string; completas?: string }>();
  const examMode = mode === 'confession' ? 'confession' : 'daily';
  const officeDate = examMode === 'daily' && typeof completas === 'string' && /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(completas)
    ? completas
    : undefined;
  return <ExamReading key={officeDate ?? examMode} mode={examMode} officeDate={officeDate} />;
}

function ExamReading({ mode, officeDate }: { mode: ExamMode; officeDate?: string }) {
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

  const daily = mode === 'daily';
  const title = daily ? 'Exame diário' : 'Exame para a confissão';
  const steps = daily ? dailySteps : confessionSteps;
  const last = steps.length + 2;
  const step = steps[position - 2];
  const action = nextButtonTitle(steps, position);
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
    if (position > first) setPosition(position - 1);
    else if (router.canGoBack()) router.back();
    else if (officeDate) router.replace({ pathname: '/breviario/hora', params: { data: officeDate, hora: '7' } });
    else router.replace(daily ? '/' : '/confession');
  };

  const advance = () => {
    if (position === last) setCompleted(true);
    else setPosition(position + 1);
  };

  const renderQuestions = (source: ExamSource) => source.questions.map((question) => (
    <View key={question.id} style={styles.questionRow}>
      <Text style={[styles.question, { fontSize: 16 * fontScale, lineHeight: 23 * fontScale }]}>
        {question.text}
      </Text>
      {question.grave && <Text style={[styles.grave, { color: graveColor }]}>Matéria grave</Text>}
      {question.hint?.show === 'always' && <Text style={styles.secondary}>{question.hint.text}</Text>}
    </View>
  ));

  return (
    <SafeAreaView style={styles.screen}>
      <LinearGradient
        colors={paper ? [colors.background, colors.backgroundAlt] : [colors.background, colors.cardSoft, colors.background]}
        locations={paper ? [0, 1] : [0, 0.4, 1]}
        start={{ x: 0.08, y: 0.18 }}
        end={{ x: 0.92, y: 0.92 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.frame}>
        <Header title={title} onBack={goBack} />
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Progresso do exame"
          accessibilityValue={{ min: 0, max: last + 1, now: position + 1 }}
          style={styles.track}
        >
          <View style={[styles.progress, { width: progressWidth }]} />
        </View>

        <Animated.ScrollView
          ref={scroll}
          style={[styles.scroll, { opacity }]}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {position === 0 && (
            <>
              <Text accessibilityRole="header" style={styles.title}>Oração inicial</Text>
              <Text style={styles.secondary}>{daily ? 'Um olhar sincero sobre o dia.' : 'Examine o período desde a última confissão.'}</Text>
              <Text style={styles.preview}>Prévia de leitura. Anotações e registros dependem do Cofre cifrado.</Text>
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
            </>
          )}

          {step?.kind === 'source' && (
            <>
              <Text accessibilityRole="header" style={styles.title}>{step.source.title}</Text>
              <Text style={styles.subtitle}>{step.source.subtitle}</Text>
              <Text style={styles.secondary}>{step.source.explanation}</Text>
              {!step.source.rootId && <Text style={styles.virtue}><Text style={styles.strong}>Virtudes</Text>{' · '}{step.source.virtue}</Text>}
              <Text accessibilityRole="header" style={styles.sectionTitle}>{step.source.rootId ? 'Motivações e disposições' : 'Perguntas'}</Text>
              {renderQuestions(step.source)}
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
                          {renderQuestions(source)}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </>
          )}

          {position === last && (
            <>
              <Text accessibilityRole="header" style={styles.title}>Ato de contrição</Text>
              <View style={styles.readingCard}><ReadingText prayer>{contritionPrayer}</ReadingText></View>
              <Text accessibilityRole="header" style={styles.sectionTitle}>Propósito para os próximos dias</Text>
              <Text style={styles.secondary}>Escolha um passo concreto.</Text>
            </>
          )}
        </Animated.ScrollView>

        <View style={styles.footer}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action}
            onPress={advance}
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
      </View>
      <CompletionModal
        visible={completed}
        title="Exame concluído"
        message="Você chegou ao fim da leitura. A conclusão fica apenas nesta prévia."
        primary={officeDate ? {
          label: 'Voltar às Completas',
          onPress: () => router.dismissTo({ pathname: '/breviario/hora', params: { data: officeDate, hora: '7', retomar: 'confiteor' } }),
        } : { label: 'Voltar ao início', onPress: () => router.dismissTo('/') }}
      />
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  frame: { flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' },
  track: { height: 5, borderRadius: 4, backgroundColor: colors.cardBorder, marginVertical: 12, marginHorizontal: 20, overflow: 'hidden' },
  progress: { height: '100%', borderRadius: 4, backgroundColor: colors.accent },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 11, paddingBottom: 22, gap: 12 },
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
  question: { color: colors.textPrimary, fontFamily: typography.interface },
  grave: { fontFamily: typography.semibold, fontSize: 14 },
  root: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.cardBorder },
  rootRow: { minHeight: 56, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rootCopy: { flex: 1, gap: 2 },
  rootTitle: { color: colors.textPrimary, fontFamily: typography.semibold, fontSize: 18 },
  rootQuestions: { gap: 9, paddingHorizontal: 9, paddingBottom: 10 },
  footer: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.background },
  action: { borderRadius: 16, overflow: 'hidden' },
  pressed: { opacity: 0.75 },
  actionFill: { minHeight: 53, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingVertical: 10, paddingHorizontal: 17 },
  actionLabel: { flex: 1, color: colors.textPrimary, fontFamily: typography.bold, fontSize: 16 },
});
