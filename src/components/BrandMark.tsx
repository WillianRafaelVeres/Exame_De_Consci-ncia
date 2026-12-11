import { StyleSheet, Text, View } from 'react-native';
import { typography } from '../constants/typography';
import { useBrisaColors } from '../services/brisaPreferences';

export function BrandMark({ background }: { background?: string }) {
  const colors = useBrisaColors();
  const negativeSpace = background ?? colors.background;

  return (
    <View accessible accessibilityLabel="Brisa" style={styles.row}>
      <View style={styles.monogram}>
        <Text allowFontScaling={false} style={[styles.initial, { color: colors.accent }]}>B</Text>
        <View style={[styles.crossVertical, { backgroundColor: negativeSpace }]} />
        <View style={[styles.crossHorizontal, { backgroundColor: negativeSpace }]} />
      </View>
      <Text style={[styles.name, { color: colors.textPrimary }]}>Brisa</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, flexShrink: 1 },
  monogram: { width: 37, height: 42, alignItems: 'center', justifyContent: 'center' },
  initial: { fontFamily: typography.readingHeading, fontSize: 43, lineHeight: 48 },
  crossVertical: { position: 'absolute', width: 3, height: 22, left: 17, top: 13 },
  crossHorizontal: { position: 'absolute', width: 13, height: 3, left: 12, top: 20 },
  name: { fontFamily: typography.bold, fontSize: 26, letterSpacing: 0.4, flexShrink: 1 },
});
