import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { typography } from '../constants/typography';
import { useBrisaColors } from '../services/brisaPreferences';

export function BrandMark({ background }: { background?: string }) {
  const colors = useBrisaColors();
  return (
    <View accessible accessibilityLabel="Brisa" style={[styles.row, background && { backgroundColor: background }]}>
      <Image source={require('../../assets/brand/brisa-monogram.png')} style={styles.monogram} contentFit="contain" />
      <Text testID="brisa-wordmark" numberOfLines={1} maxFontSizeMultiplier={1.5} style={[styles.name, { color: colors.textPrimary }]}>Brisa</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  monogram: { width: 32, height: 32, flexShrink: 0 },
  name: { fontFamily: typography.bold, fontSize: 26, letterSpacing: 0.3, paddingEnd: 5, flexShrink: 0 },
});
