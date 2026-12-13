import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { typography } from '../constants/typography';
import { useBrisaColors } from '../services/brisaPreferences';

export function BrandMark({ background }: { background?: string }) {
  const colors = useBrisaColors();
  return (
    <View accessible accessibilityLabel="Brisa" style={[styles.row, background && { backgroundColor: background }]}>
      <Image source={require('../../assets/brand/brisa-monogram.png')} style={styles.monogram} contentFit="contain" />
      <Text style={[styles.name, { color: colors.textPrimary }]}>Brisa</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  monogram: { width: 42, height: 42 },
  name: { fontFamily: typography.readingHeading, fontSize: 26, letterSpacing: 0.4, flexShrink: 1 },
});
