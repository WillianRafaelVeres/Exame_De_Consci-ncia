import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../src/components/Header';
import { useVault } from '../../src/context/VaultAuthContext';
import { theme } from '../../src/constants/theme';
import { typography } from '../../src/constants/typography';
import { useBrisaAppearance, useBrisaColors } from '../../src/services/brisaPreferences';

export default function ConfessionScreen() {
  const router = useRouter();
  const { vault } = useVault();
  const colors = useBrisaColors();
  const privateColor = vault.available ? colors.textPrimary : colors.textMuted;
  const paper = useBrisaAppearance() === 'paper';
  const gradient: [string, string, string] = paper
    ? ['#E6DBEB', '#DAC9DF', '#D4BDD9']
    : ['#493655', '#685474', '#7A6389'];
  const heroText = paper ? '#33233B' : '#FFF8ED';
  const heroAccent = paper ? '#60456D' : colors.accent;
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Header title="Preparar confissão" onBack={goBack} />
      <ScrollView contentContainerStyle={styles.column}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Iniciar exame para a confissão"
          onPress={() => router.push('/exam?mode=confession')}
          style={({ pressed }) => [styles.heroWrap, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={gradient}
            start={{ x: 0, y: 0.68 }}
            end={{ x: 1, y: 0.12 }}
            style={styles.hero}
          >
            <MaterialCommunityIcons name="book-cross" size={36} color={heroAccent} />
            <Text style={[styles.heroTitle, { color: heroText }]}>Exame para a confissão</Text>
            <Text style={[styles.description, { color: heroText }]}>
              Reveja sua vida desde a última confissão.
            </Text>
            <View style={styles.action}>
              <Text style={[styles.actionText, { color: heroText }]}>Iniciar exame</Text>
              <Feather name="arrow-right" size={22} color={heroAccent} />
            </View>
          </LinearGradient>
        </Pressable>

        <View style={[styles.group, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Guia da confissão"
            onPress={() => router.push('/confession/guia')}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <MaterialCommunityIcons name="book-open-variant-outline" size={27} color={colors.accent} />
            <View style={styles.rowText}>
              <Text style={[styles.actionText, { color: colors.textPrimary }]}>Guia da confissão</Text>
              <Text style={[styles.description, { color: colors.textSecondary }]}>
                Passo a passo no confessionário
              </Text>
            </View>
            <Feather name="chevron-right" size={21} color={colors.accent} />
          </Pressable>
          <View style={[styles.divider, { backgroundColor: colors.cardBorder }]} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Anotações para a confissão"
            accessibilityState={{ disabled: !vault.available }}
            disabled={!vault.available}
            onPress={() => router.push('/confession/anotacoes')}
            style={styles.row}
          >
            <Feather name="lock" size={24} color={colors.textMuted} />
            <View style={styles.rowText}>
              <Text style={[styles.actionText, { color: privateColor }]}>
                Anotações para a confissão
              </Text>
              <Text style={[styles.description, { color: colors.textMuted }]}>Acesso privado</Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.privateAction}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Registrar confissão"
            accessibilityState={{ disabled: !vault.available }}
            disabled={!vault.available}
            onPress={() => router.push('/confession/registrar')}
            style={[styles.register, { borderColor: colors.cardBorder }]}
          >
            <MaterialCommunityIcons name="calendar-check-outline" size={25} color={colors.textMuted} />
            <Text style={[styles.actionText, { color: privateColor }]}>Registrar confissão</Text>
          </Pressable>
          {!vault.available && <Text style={[styles.description, { color: colors.textSecondary }]}>
            Anotações e registro dependem do armazenamento protegido do Cofre.
          </Text>}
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
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  heroWrap: { borderRadius: theme.radius.xl, overflow: 'hidden' },
  hero: { padding: theme.spacing.lg, gap: 10, minHeight: 222, justifyContent: 'center' },
  heroTitle: { fontFamily: typography.bold, fontSize: 28 },
  description: { fontFamily: typography.interface, fontSize: 14 },
  action: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 12, marginTop: 8 },
  actionText: { fontFamily: typography.semibold, fontSize: 16, flexShrink: 1 },
  group: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, padding: theme.spacing.md },
  rowText: { flex: 1, gap: 3 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: theme.spacing.md },
  privateAction: { gap: theme.spacing.sm },
  register: {
    minHeight: 52,
    padding: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  pressed: { opacity: 0.72 },
});
