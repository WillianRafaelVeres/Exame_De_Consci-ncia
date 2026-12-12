import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Header } from '../../src/components/Header';
import { PrayerCard } from '../../src/components/PrayerCard';
import { typography } from '../../src/constants/typography';
import { findPrayerCategory } from '../../src/content/prayerLibrary';
import { useBrisaColors } from '../../src/services/brisaPreferences';

export default function PrayerCategoryScreen() {
  const colors = useBrisaColors();
  const router = useRouter();
  const { category } = useLocalSearchParams<{ category: string }>();
  const section = findPrayerCategory(category);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <Header
        title={section?.title ?? 'Orações'}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/(tabs)/prayers');
        }}
      />
      <ScrollView contentContainerStyle={styles.content}>
        {section ? section.prayers.map((prayer) => (
          <PrayerCard
            key={prayer.id}
            prayer={prayer}
            expanded={expandedId === prayer.id}
            onToggle={() => setExpandedId((current) => current === prayer.id ? null : prayer.id)}
          />
        )) : (
          <Text accessibilityRole="header" style={[styles.empty, { color: colors.textPrimary }]}>Categoria indisponível</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 16, gap: 10 },
  empty: { fontFamily: typography.semibold, fontSize: 17 },
});
