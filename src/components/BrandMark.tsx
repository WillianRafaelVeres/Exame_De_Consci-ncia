import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import { typography } from '../constants/typography';
import { useBrisaColors, useBrisaTokens } from '../services/brisaPreferences';

export function BrandMark({ background, subtitle }: { background?: string; subtitle?: string }) {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  return (
    <View accessible accessibilityLabel="Brisa" style={[styles.row, background && { backgroundColor: background }]}>
      <View style={[styles.badge, { borderColor: tokens.goldBorder }]}>
        <Image source={require('../../assets/brand/brisa-monogram.png')} style={styles.monogram} contentFit="contain" />
      </View>
      <View style={styles.copy}>
        <Text testID="brisa-wordmark" numberOfLines={1} maxFontSizeMultiplier={1.5} style={[styles.name, { color: colors.textPrimary }]}>
          Brisa
        </Text>
        {subtitle && (
          <Text numberOfLines={1} style={[styles.subtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 },
  badge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#141720',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    flexShrink: 0,
  },
  monogram: { width: 32, height: 32 },
  copy: { flexShrink: 1, minWidth: 0 },
  name: { fontFamily: typography.bold, fontSize: 22, letterSpacing: 0.2, lineHeight: 25, paddingEnd: 4 },
  subtitle: { fontFamily: typography.interface, fontSize: 12, marginTop: 1 },
});
