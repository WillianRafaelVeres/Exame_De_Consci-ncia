import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Header } from '../../src/components/Header';
import { ReadingText } from '../../src/components/ReadingText';
import { typography } from '../../src/constants/typography';
import { useBrisaColors, useBrisaTokens } from '../../src/services/brisaPreferences';

export default function ConfessionGuideScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/confession');
  };

  return (
    <BrisaScreen>
      <Header title="Guia da confissão" onBack={goBack} />
      <ScrollView contentContainerStyle={styles.column} showsVerticalScrollIndicator={false}>
        <LinearGradient
          colors={[...tokens.heroGradient]}
          start={{ x: 0, y: 0.1 }}
          end={{ x: 1, y: 0.95 }}
          style={[styles.hero, { borderColor: tokens.heroBorder }]}
        >
          <View style={[styles.pill, { backgroundColor: tokens.heroPillBg }]}>
            <Text style={[styles.pillText, { color: tokens.heroPillText }]}>Passo a passo</Text>
          </View>
          <Text style={[styles.heroTitle, { color: tokens.heroTitle }]}>Como fazer uma boa confissão</Text>
          <Text style={[styles.heroSub, { color: tokens.heroSub }]}>
            Orientações simples para antes, durante e depois do confessionário.
          </Text>
        </LinearGradient>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Text accessibilityRole="header" style={[styles.tag, { color: colors.accent }]}>1 · ANTES DA CONFISSÃO</Text>
          <ReadingText>
            Faça o exame com calma. Arrependa-se e faça o propósito de evitar o pecado.
          </ReadingText>
        </View>

        <LinearGradient
          colors={[...tokens.purpleCardGradient]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.card, { borderColor: tokens.goldBorder }]}
        >
          <Text accessibilityRole="header" style={[styles.tag, { color: colors.accent }]}>2 · NO CONFESSIONÁRIO</Text>
          <ReadingText>
            Faça o sinal da cruz e diga há quanto tempo foi sua última confissão.
          </ReadingText>
          <View style={[styles.quoteBox, { borderLeftColor: colors.accent, backgroundColor: tokens.purpleSoftBg }]}>
            <ReadingText style={styles.quote}>
              Padre, abençoai-me, porque pequei.
            </ReadingText>
          </View>
          <ReadingText>
            Confesse seus pecados com clareza. Escute o padre, reze o Ato de contrição quando for pedido e receba a absolvição.
          </ReadingText>
        </LinearGradient>

        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Text accessibilityRole="header" style={[styles.tag, { color: colors.accent }]}>3 · DEPOIS DA CONFISSÃO</Text>
          <ReadingText>
            Cumpra a penitência recebida e agradeça a Deus pelo perdão.
          </ReadingText>
        </View>
      </ScrollView>
    </BrisaScreen>
  );
}

const styles = StyleSheet.create({
  column: {
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 28,
    gap: 14,
  },
  hero: { borderRadius: 22, borderWidth: 1, padding: 18, gap: 6 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, marginBottom: 4 },
  pillText: { fontSize: 12, fontFamily: typography.semibold },
  heroTitle: { fontFamily: typography.bold, fontSize: 20, lineHeight: 25 },
  heroSub: { fontFamily: typography.interface, fontSize: 13.5, lineHeight: 19 },
  card: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 10 },
  tag: { fontFamily: typography.bold, fontSize: 12, letterSpacing: 0.7 },
  quoteBox: { borderLeftWidth: 3, borderTopRightRadius: 12, borderBottomRightRadius: 12, paddingVertical: 10, paddingHorizontal: 14 },
  quote: { fontStyle: 'italic' },
});
