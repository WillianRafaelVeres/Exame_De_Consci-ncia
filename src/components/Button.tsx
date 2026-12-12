import React from 'react';
import { Feather } from '@expo/vector-icons';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ViewStyle,
  ActivityIndicator,
  View,
} from 'react-native';
import { theme } from '../constants/theme';
import { typography } from '../constants/typography';
import { useBrisaColors } from '../services/brisaPreferences';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  arrow?: boolean; // texto à esquerda e seta à direita, como nas telas de oração
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  arrow = false,
}: ButtonProps) {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const isDisabled = disabled || loading;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      onPress={onPress}
      disabled={isDisabled}
      style={[
        styles.base,
        styles[variant],
        isDisabled && styles.disabled,
        style,
      ]}
      activeOpacity={0.75}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === 'primary' ? colors.onAccent : colors.accent}
          size="small"
        />
      ) : arrow ? (
        <View style={styles.arrowRow}>
          <Text style={[styles.text, styles.arrowLabel, styles[`${variant}Text`], isDisabled && styles.disabledText]}>
            {title}
          </Text>
          <Feather name="arrow-right" size={21} color={variant === 'primary' ? colors.onAccent : colors.accent} />
        </View>
      ) : (
        <Text style={[styles.text, styles[`${variant}Text`], isDisabled && styles.disabledText]}>
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  base: {
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  arrowRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10 },
  arrowLabel: { flex: 1, textAlign: 'left' },
  primary: {
    backgroundColor: colors.accent,
  },
  secondary: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: colors.accent,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  danger: {
    backgroundColor: colors.error,
  },
  disabled: {
    opacity: 0.4,
  },
  text: {
    fontSize: theme.fontSize.md,
    fontFamily: typography.semibold,
    textAlign: 'center',
    letterSpacing: 0.3,
  },
  primaryText: {
    color: colors.onAccent,
  },
  secondaryText: {
    color: colors.accent,
  },
  ghostText: {
    color: colors.textSecondary,
  },
  dangerText: {
    color: colors.white,
  },
  disabledText: {
    opacity: 0.7,
  },
});
