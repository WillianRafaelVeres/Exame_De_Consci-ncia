import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { typography } from '../../src/constants/typography';
import { prayerCategories } from '../../src/content/prayerLibrary';
import { useBrisaColors } from '../../src/services/brisaPreferences';

export default function PrayersScreen() {
  const colors = useBrisaColors();
  const router = useRouter();

  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.content}>
        {prayerCategories.map((category) => (
          <Pressable
            key={category.id}
            accessibilityRole="button"
            accessibilityLabel={category.title}
            onPress={() => router.push({ pathname: '/prayers/[category]', params: { category: category.id } })}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: pressed ? colors.cardSoft : colors.card, borderColor: colors.cardBorder },
            ]}
          >
            <View style={[styles.icon, { backgroundColor: colors.cardSoft }]}>
              <Feather name="book-open" color={colors.accent} size={21} />
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{category.title}</Text>
            <Feather name="chevron-right" color={colors.accent} size={20} />
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 12, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 49, padding: 7, gap: 9, borderWidth: 1, borderRadius: 16 },
  icon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  title: { flex: 1, fontFamily: typography.semibold, fontSize: 17 },
});
