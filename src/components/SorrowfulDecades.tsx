import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from './Button';
import { ReadingText } from './ReadingText';
import { typography } from '../constants/typography';
import { rosaryMysteries } from '../content/rosary';
import { mysteryLabels } from '../content/rosarySchedule';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useBrisaColors } from '../services/brisaPreferences';

type Scene = { animation: number; still: number };

const scenes: readonly Scene[] = [
  {
    animation: require('../../assets/rosary/01-agonia-no-horto.webp'),
    still: require('../../assets/rosary/01-agonia-no-horto.png'),
  },
  {
    animation: require('../../assets/rosary/02-flagelacao-de-jesus.webp'),
    still: require('../../assets/rosary/02-flagelacao-de-jesus.png'),
  },
  {
    animation: require('../../assets/rosary/03-coroacao-de-espinhos.webp'),
    still: require('../../assets/rosary/03-coroacao-de-espinhos.png'),
  },
  {
    animation: require('../../assets/rosary/04-jesus-carrega-a-cruz.webp'),
    still: require('../../assets/rosary/04-jesus-carrega-a-cruz.png'),
  },
  {
    animation: require('../../assets/rosary/05-crucificacao.webp'),
    still: require('../../assets/rosary/05-crucificacao.png'),
  },
];

export function SorrowfulDecades() {
  const router = useRouter();
  const colors = useBrisaColors();
  const [index, setIndex] = useState(0);
  const { decades } = rosaryMysteries.sorrowful;
  const decade = decades[index];
  const scene = scenes[index];
  const last = index === decades.length - 1;

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ title: mysteryLabels.sorrowful }} />
      <LinearGradient
        pointerEvents="none"
        colors={[colors.cardSoft, colors.background]}
        style={StyleSheet.absoluteFill}
      />
      <ScrollView key={index} style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={[styles.count, { color: colors.accent }]}>{index + 1}º mistério de {decades.length}</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>{decade.title}</Text>
        {scene && <DecadeScene scene={scene} title={decade.title} />}
        <ReadingText>{decade.meditation}</ReadingText>
        <View style={[styles.passage, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
          <Text style={[styles.reference, { color: colors.purpleSoft }]}>Resumo da passagem · {decade.reference}</Text>
          <ReadingText>{decade.scripture}</ReadingText>
        </View>
      </ScrollView>
      <View style={styles.actions}>
        <Button
          title={last ? 'Voltar aos mistérios' : 'Próximo'}
          onPress={() => {
            if (last) router.dismissTo('/(tabs)/rosary-groups');
            else setIndex(index + 1);
          }}
        />
      </View>
    </SafeAreaView>
  );
}

function DecadeScene({ scene, title }: { scene: Scene; title: string }) {
  const { ready, reduced } = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const colors = useBrisaColors();
  const sceneHeight = Math.min((width - 32) / 2.5, height * 0.19, 150);
  const [animationFailed, setAnimationFailed] = useState(false);
  const animate = !reduced && !animationFailed;

  return (
    <View style={[styles.scene, { height: sceneHeight, borderColor: colors.cardBorder, backgroundColor: colors.cardSoft }]}>
      {ready && (
        <Image
          source={animate ? scene.animation : scene.still}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          autoplay={animate}
          accessible
          accessibilityLabel={'Cena: ' + title}
          onError={() => setAnimationFailed(true)}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 16, gap: 10 },
  count: { fontSize: 13, textAlign: 'center', fontFamily: typography.semibold },
  title: { fontSize: 23, textAlign: 'center', fontFamily: typography.bold },
  scene: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  passage: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 5 },
  reference: { fontSize: 14, fontFamily: typography.readingHeading },
  actions: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 6, paddingBottom: 12 },
});
