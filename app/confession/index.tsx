import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ScrollView, Pressable, StyleSheet, Text, View } from 'react-native';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Button } from '../../src/components/Button';
import { Header } from '../../src/components/Header';
import { useVault } from '../../src/context/VaultAuthContext';
import { typography } from '../../src/constants/typography';
import { useBrisaColors, useBrisaTokens } from '../../src/services/brisaPreferences';

export default function ConfessionScreen() {
  const router = useRouter();
  const { vault, generation, unavailableMessage } = useVault();
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const privateColor = vault.available ? colors.textPrimary : colors.textMuted;

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <BrisaScreen>
      <Header title="Preparar confissão" onBack={goBack} />
      <ScrollView style={styles.body} showsVerticalScrollIndicator={false} contentContainerStyle={styles.column}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Iniciar exame para a confissão"
          onPress={() => router.push('/exam?mode=confession')}
          style={({ pressed }) => [styles.heroWrap, { borderColor: tokens.heroBorder }, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={[...tokens.heroGradient]}
            start={{ x: 0, y: 0.1 }}
            end={{ x: 1, y: 0.95 }}
            style={styles.hero}
          >
            <View style={styles.heroTopRow}>
              <View style={[styles.statusPill, { backgroundColor: tokens.heroPillBg }]}>
                <Text style={[styles.statusPillText, { color: tokens.heroPillText }]}>Exame completo</Text>
              </View>
            </View>
            <View>
              <Text style={[styles.heroTitle, { color: tokens.heroTitle }]}>Exame para a confissão</Text>
              <Text style={[styles.heroSub, { color: tokens.heroSub }]}>
                Reveja sua vida com calma desde a última confissão.
              </Text>
            </View>
            <View style={styles.heroCtaWrap}>
              <View style={[styles.heroCtaBtn, { backgroundColor: tokens.heroBtnBg }]}>
                <Text style={[styles.heroCtaText, { color: tokens.heroBtnText }]}>Iniciar exame</Text>
                <Feather name="arrow-right" size={16} color={tokens.heroBtnText} />
              </View>
            </View>
          </LinearGradient>
        </Pressable>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.purpleSoft }]}>
            NO CONFESSIONÁRIO E ANOTAÇÕES
          </Text>
          <View style={[styles.group, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Guia da confissão"
              onPress={() => router.push('/confession/guia')}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.iconTile, { backgroundColor: tokens.accentSoftBg }]}>
                <MaterialCommunityIcons name="book-open-variant-outline" size={20} color={colors.accent} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.actionText, { color: colors.textPrimary }]}>Guia da confissão</Text>
                <Text style={[styles.description, { color: colors.textSecondary }]}>
                  Passo a passo: antes, durante e depois
                </Text>
              </View>
              <Feather name="chevron-right" size={19} color={colors.accent} />
            </Pressable>

            <View style={[styles.divider, { backgroundColor: colors.cardBorder }]} />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Anotações para a confissão"
              onPress={() => router.push('/confession/anotacoes')}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.iconTile, { backgroundColor: tokens.purpleSoftBg }]}>
                <Feather name="lock" size={19} color={vault.available ? colors.purpleSoft : colors.textMuted} />
              </View>
              <View style={styles.rowText}>
                <Text style={[styles.actionText, { color: privateColor }]}>Anotações para a confissão</Text>
                <Text style={[styles.description, { color: colors.textSecondary }]}>
                  Pede a senha ou a biometria do celular
                </Text>
              </View>
              <View style={[styles.miniPill, { backgroundColor: generation > 0 ? tokens.successBg : colors.cardElevated }]}>
                <Text style={[styles.miniPillText, { color: generation > 0 ? colors.success : colors.textSecondary }]}>
                  {generation > 0 ? 'Aberto' : 'Bloqueado'}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.purpleSoft }]}>
            DEPOIS DE CONFESSAR
          </Text>
          <LinearGradient
            colors={[...tokens.purpleCardGradient]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.purpleCard, { borderColor: tokens.goldBorder }]}
          >
            <Text style={[styles.cardCopy, { color: colors.textSecondary }]}>
              Quando concluir a confissão, registre aqui para encerrar este período e apagar as anotações com segurança. Suas intenções do Terço e preferências continuam.
            </Text>
            <Button
              title="Registrar confissão"
              variant="secondary"
              onPress={() => router.push('/confession/registrar')}
            />
            {!vault.available && (
              <Text style={[styles.description, { color: colors.textSecondary }]}>
                {unavailableMessage}
              </Text>
            )}
          </LinearGradient>
        </View>
      </ScrollView>
    </BrisaScreen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  column: {
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 16,
  },
  heroWrap: { borderRadius: 22, overflow: 'hidden', borderWidth: 1 },
  hero: { minHeight: 168, padding: 18, justifyContent: 'space-between', gap: 10 },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', minHeight: 26 },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusPillText: { fontSize: 12, fontFamily: typography.semibold },
  heroTitle: { fontFamily: typography.bold, fontSize: 23, lineHeight: 27 },
  heroSub: { fontFamily: typography.interface, fontSize: 13.5, marginTop: 3, lineHeight: 19 },
  heroCtaWrap: { flexDirection: 'row', alignItems: 'center' },
  heroCtaBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  heroCtaText: { fontSize: 13.5, fontFamily: typography.bold },
  section: { gap: 9 },
  sectionTitle: { fontSize: 12, fontFamily: typography.bold, letterSpacing: 0.7, paddingHorizontal: 2 },
  group: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 14, paddingVertical: 13 },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  actionText: { fontFamily: typography.semibold, fontSize: 15, flexShrink: 1 },
  description: { fontFamily: typography.interface, fontSize: 12.5, lineHeight: 18 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 64 },
  miniPill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  miniPillText: { fontSize: 11, fontFamily: typography.semibold },
  purpleCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  cardCopy: { fontFamily: typography.interface, fontSize: 13.5, lineHeight: 20 },
  pressed: { opacity: 0.74 },
});
