import { useCallback, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { BrisaScreen } from '../../src/components/BrisaScreen';
import { Header } from '../../src/components/Header';
import { PrayerCard } from '../../src/components/PrayerCard';
import { SelectionPages } from '../../src/components/SelectionPages';
import { typography } from '../../src/constants/typography';
import { findPrayerCategory } from '../../src/content/prayerLibrary';
import { useBrisaColors } from '../../src/services/brisaPreferences';

export default function PrayerCategoryScreen() {
  const colors = useBrisaColors();
  const router = useRouter();
  const { category, prayer: initialPrayer } = useLocalSearchParams<{ category: string; prayer?: string }>();
  const section = findPrayerCategory(category);
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    initialPrayer && section?.prayers.some((item) => item.id === initialPrayer) ? initialPrayer : null,
  );
  const selected = section?.prayers.find((item) => item.id === selectedId);
  const back = useCallback(() => {
    if (selected) setSelectedId(null);
    else if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/prayers');
  }, [router, selected]);

  useFocusEffect(useCallback(() => {
    const hardware = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!selected) return false;
      setSelectedId(null);
      return true;
    });
    return () => hardware.remove();
  }, [selected]));

  return (
    <BrisaScreen>
      <Header title={section?.title ?? 'Orações'} onBack={back} />
      {selected ? (
        <ScrollView key={selected.id} style={styles.screen} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <PrayerCard prayer={selected} expanded onToggle={() => setSelectedId(null)} />
        </ScrollView>
      ) : (
        <View style={[styles.content, styles.screen]}>
          {section ? <SelectionPages items={section.prayers.map((prayer) => (
            <Pressable key={prayer.id} accessibilityRole="button" accessibilityLabel={prayer.title}
              onPress={() => setSelectedId(prayer.id)}
              style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>{prayer.title}</Text>
              <Feather name="chevron-right" size={18} color={colors.accent} />
            </Pressable>
          ))} /> : <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Categoria indisponível</Text>}
        </View>
      )}
    </BrisaScreen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 12 },
  card: { flexDirection: 'row', alignItems: 'center', minHeight: 49, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 13, borderWidth: 1, gap: 10 },
  title: { flex: 1, fontFamily: typography.semibold, fontSize: 16 },
});
