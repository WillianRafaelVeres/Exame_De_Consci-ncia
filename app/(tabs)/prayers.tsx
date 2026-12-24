import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Header } from '../../src/components/Header';
import { localTodayISO } from '../../src/breviario/ui/format';
import { typography } from '../../src/constants/typography';
import { prayerCategories } from '../../src/content/prayerLibrary';
import { useBrisaColors, useBrisaTokens } from '../../src/services/brisaPreferences';

const FEATURED_IDS = [
  'salve_rainha',
  'alma_de_cristo',
  'vinde_espirito_santo',
  'anjo_guarda',
  'memorare',
  'a_vossa_protecao',
  'comunhao_espiritual_santo_afonso',
  'sao_miguel',
  'sao_jose',
  'sao_francisco_instrumento_paz',
  'ato_fe',
  'ato_caridade',
];

function dailyFeaturedPrayer() {
  const all = prayerCategories.flatMap((category) =>
    category.prayers.map((prayer) => ({
      categoryId: category.id,
      categoryTitle: category.title,
      prayerId: prayer.id,
      prayerTitle: prayer.title,
    })),
  );
  const pool = FEATURED_IDS
    .map((id) => all.find((item) => item.prayerId === id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const candidates = pool.length > 0 ? pool : all;
  // Escolhe uma oração diferente a cada dia com base na data civil local.
  const [y, m, d] = localTodayISO().split('-').map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return candidates[((dayNumber % candidates.length) + candidates.length) % candidates.length];
}

export default function PrayersScreen() {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const router = useRouter();
  const totalPrayers = prayerCategories.reduce((sum, cat) => sum + cat.prayers.length, 0);
  const featured = useMemo(() => dailyFeaturedPrayer(), []);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <BrisaScreen>
      <Header title="Orações" onBack={goBack} />
      <ScrollView style={styles.body} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {featured && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Sugestão de hoje: ${featured.prayerTitle}`}
            onPress={() =>
              router.push({
                pathname: '/prayers/[category]',
                params: { category: featured.categoryId, prayer: featured.prayerId },
              })
            }
            style={({ pressed }) => [styles.heroWrap, { borderColor: tokens.heroBorder }, pressed && styles.pressed]}
          >
            <LinearGradient
              colors={[...tokens.heroGradient]}
              start={{ x: 0, y: 0.1 }}
              end={{ x: 1, y: 0.95 }}
              style={styles.hero}
            >
              <View style={[styles.pill, { backgroundColor: tokens.heroPillBg }]}>
                <Text style={[styles.pillText, { color: tokens.heroPillText }]}>
                  Sugestão de hoje · {totalPrayers} orações
                </Text>
              </View>
              <View>
                <Text style={[styles.heroTitle, { color: tokens.heroTitle }]}>{featured.prayerTitle}</Text>
                <Text style={[styles.heroSub, { color: tokens.heroSub }]}>
                  {featured.categoryTitle} · muda a cada dia, sempre offline.
                </Text>
              </View>
              <View style={styles.heroCtaWrap}>
                <View style={[styles.heroCtaBtn, { backgroundColor: tokens.heroBtnBg }]}>
                  <Text style={[styles.heroCtaText, { color: tokens.heroBtnText }]}>Rezar agora</Text>
                  <Feather name="arrow-right" size={16} color={tokens.heroBtnText} />
                </View>
              </View>
            </LinearGradient>
          </Pressable>
        )}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.purpleSoft }]}>
              CATEGORIAS
            </Text>
            <Text style={[styles.sectionMeta, { color: colors.accent }]}>{prayerCategories.length} grupos</Text>
          </View>

          <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
            {prayerCategories.map((category, idx) => {
              const isPurple = idx % 2 === 1;
              return (
                <React.Fragment key={category.id}>
                  {idx > 0 && <View style={[styles.divider, { backgroundColor: colors.cardBorder }]} />}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={category.title}
                    onPress={() => router.push({ pathname: '/prayers/[category]', params: { category: category.id } })}
                    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                  >
                    <View style={[styles.iconTile, { backgroundColor: isPurple ? tokens.purpleSoftBg : tokens.accentSoftBg }]}>
                      <MaterialCommunityIcons
                        name="hands-pray"
                        color={isPurple ? colors.purpleSoft : colors.accent}
                        size={20}
                      />
                    </View>
                    <View style={styles.rowBody}>
                      <Text style={[styles.title, { color: colors.textPrimary }]}>{category.title}</Text>
                      <Text style={[styles.sub, { color: colors.textSecondary }]}>
                        {category.prayers.length === 1 ? '1 oração' : `${category.prayers.length} orações`}
                      </Text>
                    </View>
                    <Feather name="chevron-right" color={colors.accent} size={19} />
                  </Pressable>
                </React.Fragment>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </BrisaScreen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1 },
  content: {
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 24,
    gap: 16,
  },
  heroWrap: { borderRadius: 22, overflow: 'hidden', borderWidth: 1 },
  hero: { minHeight: 166, padding: 18, justifyContent: 'space-between', gap: 10 },
  pill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 12, fontFamily: typography.semibold },
  heroTitle: { fontSize: 23, fontFamily: typography.bold, lineHeight: 27 },
  heroSub: { fontSize: 13.5, fontFamily: typography.interface, marginTop: 3, lineHeight: 19 },
  heroCtaWrap: { flexDirection: 'row', alignItems: 'center' },
  heroCtaBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  heroCtaText: { fontSize: 13.5, fontFamily: typography.bold },
  section: { gap: 9 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingHorizontal: 2 },
  sectionTitle: { fontSize: 12, fontFamily: typography.bold, letterSpacing: 0.7 },
  sectionMeta: { fontSize: 12, fontFamily: typography.semibold },
  cardGroup: { borderWidth: 1, borderRadius: 18, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: 64 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 14, paddingVertical: 12, gap: 12 },
  iconTile: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  rowBody: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: typography.semibold, fontSize: 15.5 },
  sub: { fontFamily: typography.interface, fontSize: 12.5 },
  pressed: { opacity: 0.74 },
});
