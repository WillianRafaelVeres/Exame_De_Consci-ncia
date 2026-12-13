import { Fragment, useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, BackHandler, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { CompletionModal } from './CompletionModal';
import { Header } from './Header';
import { ReadingText } from './ReadingText';
import { RosaryDecade } from './RosaryDecade';
import { useBreviarioPrefs } from '../breviario/ui/prefs';
import { typography } from '../constants/typography';
import { rosaryMysteries, type RosaryMysteryKey } from '../content/rosary';
import { mysteryLabels } from '../content/rosarySchedule';
import { rosaryAngelus, rosaryOffering, rosaryThanksgiving, salveRainhaParagraphs, signOfTheCross } from '../content/rosaryPrayers';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useBrisaColors } from '../services/brisaPreferences';

type Props = { groups: readonly RosaryMysteryKey[]; completeRosary: boolean };

export function RosarySession({ groups, completeRosary }: Props) {
  const router = useRouter();
  const colors = useBrisaColors();
  const { ready, reduced } = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const [position, setPosition] = useState(0);
  const [completed, setCompleted] = useState(false);

  const decades = groups.flatMap((group) => rosaryMysteries[group].decades.map((_, index) => ({ group, index })));
  const closingPosition = decades.length + 2;
  const sessionTitle = completeRosary ? 'Rosário' : mysteryLabels[groups[0]];
  const current = decades[position - 2];

  useLayoutEffect(() => {
    if (!ready || reduced) {
      opacity.setValue(1);
      return;
    }
    opacity.setValue(0.78);
    const fade = Animated.timing(opacity, {
      toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web',
    });
    fade.start();
    return () => fade.stop();
  }, [opacity, position, ready, reduced]);

  const previous = useCallback(() => {
    if (position > 0) {
      setPosition(position - 1);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/rosary-groups');
    }
  }, [position, router]);

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (position === 0 || completed) return false;
      previous();
      return true;
    });
    return () => subscription.remove();
  }, [completed, position, previous]));

  let content: ReactNode;
  let nextLabel: string;
  if (current) {
    content = (
      <RosaryDecade
        group={current.group}
        index={current.index}
        number={position - 1}
        total={decades.length}
        motionReady={ready}
        reduced={reduced}
      />
    );
    nextLabel = 'Próximo';
  } else if (position === 0) {
    content = <Offering />;
    nextLabel = 'Rezar o Credo';
  } else if (position === 1) {
    content = <InitialPrayers />;
    nextLabel = 'Primeiro mistério';
  } else {
    content = <ClosingPrayers />;
    nextLabel = completeRosary ? 'Concluir rosário' : 'Concluir terço';
  }

  const advance = () => {
    if (position === closingPosition) setCompleted(true);
    else setPosition(position + 1);
  };
  const returnToGroups = () => router.dismissTo('/(tabs)/rosary-groups');

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <LinearGradient pointerEvents="none" colors={[colors.cardSoft, colors.background]} style={StyleSheet.absoluteFill} />
      <Header
        title={completeRosary ? 'Rosário' : 'Terço'}
        subtitle={current ? mysteryLabels[current.group] : completeRosary ? undefined : sessionTitle}
        onBack={previous}
      />
      <View
        accessibilityRole="progressbar"
        accessibilityLabel="Andamento"
        accessibilityValue={{ min: 0, max: closingPosition, now: position }}
        style={[styles.track, { backgroundColor: colors.cardBorder }]}
      >
        <View style={[styles.fill, { backgroundColor: colors.accent, width: `${Math.max(3, (position / closingPosition) * 100)}%` }]} />
      </View>
      <ScrollView testID="brisa-rosary-body" key={position} style={styles.scroll}>
        <Animated.View style={[styles.content, current && styles.decadeContent, { opacity }]}>
          {content}
        </Animated.View>
      </ScrollView>
      <View style={styles.actions}>
        <Button title={nextLabel} onPress={advance} arrow />
      </View>
      <CompletionModal
        visible={completed}
        title={completeRosary ? 'Rosário concluído' : 'Terço concluído'}
        message={completeRosary ? decades.length + ' mistérios' : sessionTitle}
        primary={{ label: 'Voltar ao Terço', onPress: returnToGroups }}
      />
    </SafeAreaView>
  );
}

function PrayerHeading({ children, main = false }: { children: string; main?: boolean }) {
  const colors = useBrisaColors();
  const [{ fontScale }] = useBreviarioPrefs();
  return (
    <Text
      accessibilityRole={main ? 'header' : undefined}
      style={main
        ? [styles.heading, { color: colors.textPrimary }]
        : [styles.label, { color: colors.accent, fontSize: 17 * fontScale }]}
    >
      {children}
    </Text>
  );
}

function Offering() {
  const colors = useBrisaColors();
  return (
    <>
      <PrayerHeading main>Oferecimento</PrayerHeading>
      <View style={[styles.offering, { backgroundColor: colors.cardSoft, borderColor: colors.purpleSoft }]}>
        <PrayerHeading>Sinal da cruz</PrayerHeading>
        <ReadingText prayer>{signOfTheCross}</ReadingText>
        {rosaryOffering.map((paragraph) => <ReadingText prayer key={paragraph}>{paragraph}</ReadingText>)}
      </View>
    </>
  );
}

function InitialPrayers() {
  const colors = useBrisaColors();
  const [{ fontScale }] = useBreviarioPrefs();
  return (
    <>
      <PrayerHeading main>Orações iniciais</PrayerHeading>
      <PrayerHeading>Credo</PrayerHeading>
      <PrayerHeading>Pai-Nosso</PrayerHeading>
      {rosaryAngelus.map(([verse, response], index) => (
        <Fragment key={verse}>
          <ReadingText prayer>{verse}{'\n'}{response}</ReadingText>
          <PrayerHeading>{(index + 1) + 'ª Ave-Maria'}</PrayerHeading>
        </Fragment>
      ))}
      <Text style={[styles.label, { color: colors.textPrimary, fontSize: 17 * fontScale }]}>Glória ao Pai</Text>
    </>
  );
}

function ClosingPrayers() {
  const colors = useBrisaColors();
  return (
    <>
      <PrayerHeading main>Encerramento</PrayerHeading>
      <PrayerHeading>Agradecimento</PrayerHeading>
      <ReadingText prayer>{rosaryThanksgiving}</ReadingText>
      <View style={[styles.divider, { backgroundColor: colors.purpleSoft }]} />
      <PrayerHeading>Salve-Rainha</PrayerHeading>
      {salveRainhaParagraphs.map((paragraph) => <ReadingText prayer key={paragraph}>{paragraph}</ReadingText>)}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  track: { height: 5, borderRadius: 3, marginHorizontal: 16, marginTop: 8, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8, gap: 12 },
  decadeContent: { paddingVertical: 12, gap: 8 },
  heading: { fontSize: 25, fontFamily: typography.bold, marginBottom: 2 },
  label: { fontSize: 17, fontFamily: typography.semibold },
  offering: { borderRadius: 17, borderWidth: 1, padding: 14, gap: 12 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  actions: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10 },
});
