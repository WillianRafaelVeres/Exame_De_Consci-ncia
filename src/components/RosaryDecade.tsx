import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { ReadingText } from './ReadingText';
import { typography } from '../constants/typography';
import { rosaryMysteries, rosaryScriptureCredit, type RosaryMysteryKey } from '../content/rosary';
import { rosaryScenes, type RosaryScene } from '../content/rosaryScenes';
import { useBrisaColors } from '../services/brisaPreferences';

type Motion = { motionReady: boolean; reduced: boolean };
type Props = { group: RosaryMysteryKey; index: number; number: number; total: number } & Motion;

export function RosaryDecade({ group, index, number, total, motionReady, reduced }: Props) {
  const colors = useBrisaColors();
  const decade = rosaryMysteries[group].decades[index];
  const scene = rosaryScenes[group][index];
  const isCitation = decade.scriptureKind === 'citation';

  return (
    <>
      <Text style={[styles.count, { color: colors.accent }]}>{number}º mistério de {total}</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>{decade.title}</Text>
      {scene && <DecadeScene scene={scene} title={decade.title} motionReady={motionReady} reduced={reduced} />}
      <ReadingText>{decade.meditation}</ReadingText>
      <View style={[styles.passage, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
        <Text style={[styles.reference, { color: colors.purpleSoft }]}>
          {isCitation ? decade.reference : 'Resumo da passagem · ' + decade.reference}
        </Text>
        <ReadingText>{decade.scripture}</ReadingText>
        {isCitation && <Text style={[styles.credit, { color: colors.textSecondary }]}>{rosaryScriptureCredit}</Text>}
      </View>
    </>
  );
}

function DecadeScene({ scene, title, motionReady, reduced }: { scene: RosaryScene; title: string } & Motion) {
  const { width, height } = useWindowDimensions();
  const colors = useBrisaColors();
  const sceneHeight = Math.min((width - 32) * 0.52, height * 0.28, 224);
  const [animationFailed, setAnimationFailed] = useState(false);
  const animate = !reduced && !animationFailed;

  return (
    <View style={[styles.scene, { height: sceneHeight, borderColor: colors.cardBorder, backgroundColor: colors.cardSoft }]}>
      {motionReady && (
        <Image
          source={animate ? scene.animation : scene.still}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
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
  count: { fontSize: 13, textAlign: 'center', fontFamily: typography.semibold },
  title: { fontSize: 23, textAlign: 'center', fontFamily: typography.bold },
  scene: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  passage: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 5 },
  reference: { fontSize: 14, fontFamily: typography.readingHeading },
  credit: { fontSize: 12, fontFamily: typography.interface },
});
