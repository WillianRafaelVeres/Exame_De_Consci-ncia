import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { ReadingText } from './ReadingText';
import { typography } from '../constants/typography';
import { rosaryMysteries, rosaryScriptureCredit, type RosaryMysteryKey } from '../content/rosary';
import { rosaryScenes, type RosaryScene } from '../content/rosaryScenes';
import { useBrisaColors, useBrisaTokens } from '../services/brisaPreferences';

type Motion = { motionReady: boolean; reduced: boolean };
type Props = { group: RosaryMysteryKey; index: number; number: number; total: number } & Motion;

export function RosaryDecade({ group, index, number, total, motionReady, reduced }: Props) {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const decade = rosaryMysteries[group].decades[index];
  const scene = rosaryScenes[group][index];
  const isCitation = decade.scriptureKind === 'citation';

  return (
    <View style={styles.wrap}>
      {scene && <DecadeScene scene={scene} title={decade.title} motionReady={motionReady} reduced={reduced} />}

      <LinearGradient
        colors={[...tokens.purpleCardGradient]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.meditationCard, { borderColor: tokens.goldBorder }]}
      >
        <Text style={[styles.count, { color: colors.accent }]}>
          {`${number}º MISTÉRIO DE ${total} · ${decade.reference}`}
        </Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
          {decade.title}
        </Text>
        <ReadingText>{decade.meditation}</ReadingText>
      </LinearGradient>

      <View style={[styles.passage, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
        <Text style={[styles.reference, { color: colors.purpleSoft }]}>
          {isCitation ? decade.reference : 'Resumo da passagem · ' + decade.reference}
        </Text>
        <ReadingText prayer>{decade.scripture}</ReadingText>
        {isCitation && <Text style={[styles.credit, { color: colors.textMuted }]}>{rosaryScriptureCredit}</Text>}
      </View>
    </View>
  );
}

function DecadeScene({ scene, title, motionReady, reduced }: { scene: RosaryScene; title: string } & Motion) {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const [animationFailed, setAnimationFailed] = useState(false);
  const animate = !reduced && !animationFailed;

  return (
    <View
      testID="brisa-rosary-scene"
      style={[styles.scene, { backgroundColor: colors.cardSoft, borderColor: tokens.goldBorder }]}
    >
      {motionReady && (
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
  wrap: { gap: 14 },
  scene: { width: '100%', aspectRatio: 5 / 2, borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  meditationCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 8 },
  count: { fontSize: 11.5, fontFamily: typography.bold, letterSpacing: 0.6 },
  title: { fontSize: 20, fontFamily: typography.bold, lineHeight: 25 },
  passage: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 8 },
  reference: { fontSize: 13.5, fontFamily: typography.semibold },
  credit: { fontSize: 11.5, fontFamily: typography.interface, marginTop: 2 },
});
