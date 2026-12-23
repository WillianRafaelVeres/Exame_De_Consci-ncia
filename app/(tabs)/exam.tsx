import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { type Href, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useBreviarioPrefs } from '../../src/breviario/ui/prefs';
import { theme } from '../../src/constants/theme';
import { typography } from '../../src/constants/typography';
import { useBrisaColors, useBrisaAppearance } from '../../src/services/brisaPreferences';
import { MENU_GAP, MENU_MAX_WIDTH, MENU_PADDING, menuColumns, menuTextScale } from '../../src/utils/menuLayout';

type Icon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
interface Entry { icon: Icon; title: string; subtitle: string; path: Href }

const PRIMARY: Entry[] = [
  {
    icon: 'weather-night', title: 'Exame diário', path: '/exam?mode=daily',
    subtitle: 'Os dez mandamentos, omissões, raízes e ato de contrição.',
  },
  {
    icon: 'shield-outline', title: 'Exame para a confissão', path: '/exam?mode=confession&origem=aba-exame',
    subtitle: 'Preceitos, mandamentos e pecados capitais.',
  },
];

const SECONDARY: Entry[] = [
  { icon: 'format-list-bulleted', title: 'Mandamentos', subtitle: 'Estudar os 10 mandamentos', path: '/(tabs)/guide?section=commandments' },
  { icon: 'heart-outline', title: 'Pecados capitais', subtitle: 'Pecados e virtudes', path: '/(tabs)/guide?section=capital-sins' },
  { icon: 'briefcase-outline', title: 'Estado de vida', subtitle: 'Deveres concretos', path: '/(tabs)/guide?section=state-life' },
  { icon: 'book-open-variant-outline', title: 'Guia espiritual', subtitle: 'Conteúdo completo', path: '/(tabs)/guide' },
];

/** Largura da palavra mais larga de cada tipo de cartão, em múltiplos do tamanho da fonte (medida na fonte em negrito). */
const WIDEST_PRIMARY = 5;
const WIDEST_SECONDARY = 7;
const PRIMARY_INSET = 2 * 14 + 2;
const SECONDARY_INSET = 2 * 12 + 2;

export default function ExamTabScreen() {
  const colors = useBrisaColors();
  const paper = useBrisaAppearance() === 'paper';
  const router = useRouter();
  const { width: windowWidth, height, fontScale } = useWindowDimensions();
  // Largura realmente livre, sem as margens de segurança do aparelho.
  const [width, setWidth] = useState(windowWidth);
  const [prefs] = useBreviarioPrefs();
  const scale = menuTextScale(prefs.fontScale, fontScale);
  const total = scale * fontScale;
  const roomy = width / total >= 350 && height / total >= 700;
  const primaryTitle = roomy ? 22 : 20;
  const primaryIcon = roomy ? 42 : 30;
  const secondaryTitle = roomy ? 17 : 15;
  const styles = makeStyles(colors, scale, roomy);
  // Altura comum (três linhas) para ícones e títulos vizinhos ficarem alinhados mesmo quando um deles quebra.
  const copyHeight = (styles.secondaryTitle.lineHeight + 2 * styles.secondaryText.lineHeight) * fontScale + 2;
  // Um sob o outro, os dois exames também ficam do mesmo tamanho (duas linhas de título e três de texto).
  const stackedCopyHeight = (2 * styles.primaryTitle.lineHeight + 3 * styles.primaryText.lineHeight) * fontScale + 6;
  const primaryColumns = menuColumns(width, WIDEST_PRIMARY * primaryTitle * total + PRIMARY_INSET);
  const secondaryColumns = menuColumns(width, WIDEST_SECONDARY * secondaryTitle * total + SECONDARY_INSET);

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.container}>
      <ScrollView testID="brisa-exam-menu" onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)} style={styles.body} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={[styles.primaryGroup, primaryColumns === 2 && styles.sideBySide]}>
          {PRIMARY.map(({ icon, title, subtitle, path }) => (
            <TouchableOpacity
              key={title}
              accessibilityRole="button"
              accessibilityLabel={title}
              accessibilityHint={subtitle}
              onPress={() => router.push(path)}
              activeOpacity={0.82}
              style={[styles.primaryWrap, primaryColumns === 2 && styles.half]}
            >
              <LinearGradient
                colors={paper ? [colors.cardSoft, colors.card] : ['#554362', '#74607F']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.primaryCard}
              >
                <MaterialCommunityIcons name={icon} size={primaryIcon} color={colors.accent} />
                <View style={[styles.primaryCopy, primaryColumns === 1 && { minHeight: stackedCopyHeight }]}>
                  <Text style={[styles.primaryTitle, { fontSize: primaryTitle * scale }]}>{title}</Text>
                  <Text style={styles.primaryText}>{subtitle}</Text>
                </View>
                <View style={styles.primaryPill}>
                  <Feather name="play" size={14} color={colors.onAccent} />
                  <Text style={styles.primaryPillText}>Começar</Text>
                </View>
              </LinearGradient>
            </TouchableOpacity>
          ))}
        </View>

        {(secondaryColumns === 2 ? [SECONDARY.slice(0, 2), SECONDARY.slice(2)] : SECONDARY.map((entry) => [entry])).map((row) => (
          <View key={row[0].title} style={[styles.sideBySide, styles.secondaryRow]}>
            {row.map(({ icon, title, subtitle, path }) => (
              <TouchableOpacity
                key={title}
                accessibilityRole="button"
                accessibilityLabel={title}
                accessibilityHint={subtitle}
                onPress={() => router.push(path)}
                activeOpacity={0.76}
                style={[styles.half, styles.secondaryCard, secondaryColumns === 1 && styles.secondaryLine]}
              >
                <MaterialCommunityIcons name={icon} size={roomy ? 34 : 24} color={colors.accent} />
                <View style={[styles.cardCopy, secondaryColumns === 2 && { minHeight: copyHeight }]}>
                  <Text style={[styles.secondaryTitle, { fontSize: secondaryTitle * scale }]}>{title}</Text>
                  <Text style={styles.secondaryText}>{subtitle}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>, scale: number, roomy: boolean) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  // Os cartões crescem (flexGrow) a partir da altura do próprio texto: enchem a tela alta e rolam na baixa, sem cortar.
  content: {
    flexGrow: 1, width: '100%', maxWidth: MENU_MAX_WIDTH, alignSelf: 'center',
    paddingHorizontal: MENU_PADDING, paddingVertical: 10, gap: MENU_GAP,
  },
  sideBySide: { flexDirection: 'row' },
  half: { flex: 1, minWidth: 0 },
  primaryGroup: { flexGrow: 1, gap: MENU_GAP },
  primaryWrap: { flexGrow: 1 },
  primaryCard: {
    flexGrow: 1,
    gap: roomy ? 14 : 8,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    padding: 14,
  },
  primaryCopy: { flexGrow: 1 },
  primaryTitle: { color: colors.textPrimary, fontFamily: typography.bold, lineHeight: (roomy ? 27 : 25) * scale },
  primaryText: { color: colors.textPrimary, fontFamily: typography.interface, fontSize: (roomy ? 14 : 13) * scale, lineHeight: (roomy ? 20 : 18) * scale, marginTop: 6 },
  primaryPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.accent,
    borderRadius: 22,
    paddingHorizontal: 13,
    paddingVertical: 8,
  },
  primaryPillText: { color: colors.onAccent, fontFamily: typography.bold, fontSize: 13 * scale },
  secondaryRow: { flexGrow: 1, gap: MENU_GAP },
  secondaryCard: {
    minHeight: 56,
    justifyContent: 'center',
    gap: roomy ? 10 : 6,
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 12,
  },
  secondaryLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 12 },
  cardCopy: { flexShrink: 1, minWidth: 0 },
  secondaryTitle: { color: colors.textPrimary, fontFamily: typography.bold, lineHeight: (roomy ? 22 : 20) * scale },
  secondaryText: { color: colors.textSecondary, fontFamily: typography.interface, fontSize: (roomy ? 13 : 12) * scale, lineHeight: (roomy ? 18 : 16) * scale, marginTop: 2 },
});
