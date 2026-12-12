import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../src/components/Header';
import { ReadingText } from '../../src/components/ReadingText';
import { theme } from '../../src/constants/theme';
import { typography } from '../../src/constants/typography';
import { useBrisaColors } from '../../src/services/brisaPreferences';

export default function ConfessionGuideScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/confession');
  };
  const heading = [styles.heading, { color: colors.accent }];
  const separator = [styles.separator, { backgroundColor: colors.purpleSoft }];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Header title="Guia da confissão" onBack={goBack} />
      <ScrollView contentContainerStyle={styles.column}>
        <View style={styles.section}>
          <Text accessibilityRole="header" style={heading}>Antes da confissão</Text>
          <ReadingText>
            Faça o exame com calma. Arrependa-se e faça o propósito de evitar o pecado.
          </ReadingText>
        </View>

        <View style={separator} />

        <View style={styles.section}>
          <Text accessibilityRole="header" style={heading}>No confessionário</Text>
          <ReadingText>
            Faça o sinal da cruz e diga há quanto tempo foi sua última confissão.
          </ReadingText>
          <ReadingText style={[styles.quote, { borderColor: colors.purpleSoft }]}>
            Padre, abençoai-me, porque pequei.
          </ReadingText>
          <ReadingText>
            Confesse seus pecados com clareza. Escute o padre, reze o Ato de contrição quando for pedido e receba a absolvição.
          </ReadingText>
        </View>

        <View style={separator} />

        <View style={styles.section}>
          <Text accessibilityRole="header" style={heading}>Depois da confissão</Text>
          <ReadingText>
            Cumpra a penitência recebida e agradeça a Deus pelo perdão.
          </ReadingText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  column: {
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    padding: theme.spacing.lg,
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.lg,
  },
  section: { gap: 10 },
  heading: { fontFamily: typography.bold, fontSize: 21 },
  separator: { height: StyleSheet.hairlineWidth },
  quote: { borderLeftWidth: 3, paddingLeft: theme.spacing.md, marginVertical: theme.spacing.xs, fontStyle: 'italic' },
});
