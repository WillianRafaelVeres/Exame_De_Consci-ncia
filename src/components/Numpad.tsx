import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../constants/theme';
import { typography } from '../constants/typography';
import { useBrisaColors } from '../services/brisaPreferences';

interface NumpadProps {
  onPress: (digit: string) => void;
  onDelete: () => void;
  disabled?: boolean;
}

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['blank', '0', 'delete'],
];

export function Numpad({
  onPress,
  onDelete,
  disabled = false,
}: NumpadProps) {
  const colors = useBrisaColors();
  const keyColors = { backgroundColor: colors.card, borderColor: colors.cardBorder };
  const handleKey = (key: string) => {
    if (disabled) return;
    if (key === 'delete') {
      onDelete();
    } else {
      onPress(key);
    }
  };

  return (
    <View style={styles.container}>
      {ROWS.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((key) => {
            if (key === 'blank') {
              return (
                <View
                  key={key}
                  style={[styles.key, styles.keyInvisible]}
                />
              );
            }

            if (key === 'delete') {
              return (
                <TouchableOpacity
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel="Apagar"
                  style={[styles.key, keyColors, disabled && styles.keyDisabled]}
                  onPress={() => handleKey(key)}
                  disabled={disabled}
                  activeOpacity={0.6}
                >
                  <Feather name="delete" size={22} color={disabled ? colors.textMuted : colors.textSecondary} />
                </TouchableOpacity>
              );
            }

            return (
              <TouchableOpacity
                key={key}
                accessibilityRole="button"
                style={[styles.key, keyColors, disabled && styles.keyDisabled]}
                onPress={() => handleKey(key)}
                disabled={disabled}
                activeOpacity={0.6}
              >
                <Text maxFontSizeMultiplier={1.5} style={[styles.keyText, { color: colors.textPrimary }]}>{key}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 320,
    alignSelf: 'center',
  },
  row: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
  },
  key: {
    flex: 1,
    height: 64,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyInvisible: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  keyDisabled: {
    opacity: 0.35,
  },
  keyText: {
    fontSize: theme.fontSize.xl,
    fontFamily: typography.interface,
  },
});
