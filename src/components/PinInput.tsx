import React from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '../constants/theme';
import { useBrisaColors } from '../services/brisaPreferences';

interface PinInputProps {
  length?: number;
  filled: number;
}

export function PinInput({ length = 6, filled }: PinInputProps) {
  const colors = useBrisaColors();
  return (
    <View accessible accessibilityLabel={`${filled} de ${length} dígitos`} style={styles.container}>
      {Array.from({ length }).map((_, index) => (
        <View
          key={index}
          style={[
            styles.dot,
            index < filled
              ? { borderColor: colors.accent, backgroundColor: colors.accent }
              : { borderColor: colors.textMuted },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
  },
});
