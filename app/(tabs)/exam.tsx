import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Header } from '../../src/components/Header';
import { typography } from '../../src/constants/typography';
import { localTodayISO } from '../../src/breviario/ui/format';
import { useBrisaColors, useBrisaTokens } from '../../src/services/brisaPreferences';
import { useExamStatus } from '../../src/services/examStatus';

type Icon = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
interface StudyEntry { icon: Icon; title: string; subtitle: string; path: Href; purple?: boolean }

const STUDY_ITEMS: StudyEntry[] = [
  { icon: 'format-list-bulleted', title: 'Mandamentos', subtitle: 'Estudar os 10 mandamentos', path: '/(tabs)/guide?section=commandments' },
  { icon: 'heart-outline', title: 'Pecados capitais', subtitle: 'Raízes e virtudes opostas', path: '/(tabs)/guide?section=capital-sins', purple: true },
  { icon: 'briefcase-outline', title: 'Estado de vida', subtitle: 'Deveres concretos da sua vocação', path: '/(tabs)/guide?section=state-life' },
  { icon: 'book-open-variant-outline', title: 'Guia espiritual', subtitle: 'Conteúdo completo para consulta', path: '/(tabs)/guide', purple: true },
];

export default function ExamTabScreen() {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const router = useRouter();
  const { lastDaily } = useExamStatus();
  const todayExamDone = lastDaily === localTodayISO();

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <BrisaScreen>
      <Header title="Exame" onBack={goBack} />
      <ScrollView testID="brisa-exam-menu" style={styles.body} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Exame diário"
          accessibilityHint="Os dez mandamentos, omissões, raízes e ato de contrição."
          onPress={() => router.push('/exam?mode=daily')}
          style={({ pressed }) => [styles.heroWrap, { borderColor: tokens.heroBorder }, pressed && styles.pressed]}
        >
          <LinearGradient
            colors={[...tokens.heroGradient]}
            start={{ x: 0, y: 0.1 }}
            end={{ x: 1, y: 0.95 }}
            style={styles.hero}
          >
            <View style={styles.heroTopRow}>
              <View style={[styles.statusPill, { backgroundColor: todayExamDone ? tokens.successBg : tokens.heroPillBg }]}>
                {todayExamDone && <Feather name="check" size={13} color={colors.success} />}
                <Text style={[styles.statusPillText, { color: todayExamDone ? colors.success : tokens.heroPillText }]}>
                  {todayExamDone ? 'Concluído hoje' : 'Diário · ~5 min'}
                </Text>
              </View>
            </View>
            <View>
              <Text style={[styles.heroTitle, { color: tokens.heroTitle }]}>Exame diário</Text>
              <Text style={[styles.heroSub, { color: tokens.heroSub }]}>
                Dez mandamentos, omissões, raízes e ato de contrição.
              </Text>
            </View>
            <View style={styles.heroCtaWrap}>
              <View style={[styles.heroCtaBtn, { backgroundColor: tokens.heroBtnBg }]}>
                <Text style={[styles.heroCtaText, { color: tokens.heroBtnText }]}>
                  {todayExamDone ? 'Rever exame diário' : 'Iniciar exame diário'}
                </Text>
                <Feather name="arrow-right" size={16} color={tokens.heroBtnText} />
              </View>
            </View>
          </LinearGradient>
        </Pressable>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.purpleSoft }]}>
            CONFISSÃO
          </Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Exame para a confissão"
              accessibilityHint="Preceitos, mandamentos e pecados capitais."
              onPress={() => router.push('/exam?mode=confession&origem=aba-exame')}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}
            >
              <View style={[styles.iconTile, { backgroundColor: tokens.purpleSoftBg }]}>
                <MaterialCommunityIcons name="shield-outline" size={20} color={colors.purpleSoft} />
              </View>
              <View style={styles.rowBody}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Exame para a confissão</Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  Preceitos, mandamentos e pecados capitais
                </Text>
              </View>
              <Feather name="chevron-right" size={19} color={colors.accent} />
            </Pressable>
          </View>
        </View>

        <View style={styles.section}>
          <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.purpleSoft }]}>
            ESTUDO E PREPARAÇÃO
          </Text>
          <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {STUDY_ITEMS.map(({ icon, title, subtitle, path, purple }, index) => (
              <React.Fragment key={title}>
                {index > 0 && <View style={[styles.divider, { backgroundColor: colors.cardBorder }]} />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={title}
                  accessibilityHint={subtitle}
                  onPress={() => router.push(path)}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <View style={[styles.iconTile, { backgroundColor: purple ? tokens.purpleSoftBg : tokens.accentSoftBg }]}>
                    <MaterialCommunityIcons name={icon} size={20} color={purple ? colors.purpleSoft : colors.accent} />
                  </View>
                  <View style={styles.rowBody}>
                    <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>{title}</Text>
                    <Text style={[styles.rowSub, { color: colors.textSecondary }]}>{subtitle}</Text>
                  </View>
                  <Feather name="chevron-right" size={19} color={colors.accent} />
                </Pressable>
              </React.Fragment>
            ))}
          </View>
        </View>
      </ScrollView>
    </BrisaScreen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  content: {
    flexGrow: 1,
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
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  statusPillText: { fontSize: 12, fontFamily: typography.semibold },
  heroTitle: { fontSize: 23, fontFamily: typography.bold, lineHeight: 27 },
  heroSub: { fontFamily: typography.interface, fontSize: 13.5, marginTop: 3, lineHeight: 19 },
  heroCtaWrap: { flexDirection: 'row', alignItems: 'center' },
  heroCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  heroCtaText: { fontSize: 13.5, fontFamily: typography.bold },
  section: { gap: 9 },
  sectionTitle: { fontSize: 12, fontFamily: typography.bold, letterSpacing: 0.7, paddingHorizontal: 2 },
  cardGroup: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 13, minHeight: 60 },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 64 },
  iconTile: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 15, fontFamily: typography.semibold },
  rowSub: { fontSize: 12.5, fontFamily: typography.interface },
  pressed: { opacity: 0.74 },
});
