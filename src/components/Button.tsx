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
import { useBrisaColors, useBrisaTokens } from '../services/brisaPreferences';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  arrow?: boolean;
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
  const tokens = useBrisaTokens();
  const styles = makeStyles(colors, tokens);
  const isDisabled = disabled || loading;
  const iconColor =
    variant === 'primary'
      ? tokens.primaryBtnText
      : variant === 'danger'
        ? colors.white
        : colors.accent;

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
      activeOpacity={0.78}
    >
      {loading ? (
        <ActivityIndicator color={iconColor} size="small" />
      ) : arrow ? (
        <View style={styles.arrowRow}>
          <Text style={[styles.text, styles.arrowLabel, styles[`${variant}Text`], isDisabled && styles.disabledText]}>
            {title}
          </Text>
          <Feather name="arrow-right" size={19} color={iconColor} />
        </View>
      ) : (
        <Text style={[styles.text, styles[`${variant}Text`], isDisabled && styles.disabledText]}>
          {title}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const makeStyles = (
  colors: ReturnType<typeof useBrisaColors>,
  tokens: ReturnType<typeof useBrisaTokens>,
) => StyleSheet.create({
  base: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  arrowRow: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 10 },
  arrowLabel: { flex: 1, textAlign: 'left' },
  primary: {
    backgroundColor: tokens.primaryBtnBg,
  },
  secondary: {
    backgroundColor: tokens.secondaryBtnBg,
    borderWidth: 1,
    borderColor: tokens.secondaryBtnBorder,
  },
  ghost: {
    backgroundColor: 'transparent',
  },
  danger: {
    backgroundColor: colors.error,
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    fontSize: 15,
    fontFamily: typography.bold,
    textAlign: 'center',
    flexShrink: 1,
  },
  primaryText: {
    color: tokens.primaryBtnText,
  },
  secondaryText: {
    color: tokens.secondaryBtnText,
    fontFamily: typography.semibold,
  },
  ghostText: {
    color: colors.textSecondary,
    fontFamily: typography.semibold,
  },
  dangerText: {
    color: colors.white,
  },
  disabledText: {
    opacity: 0.75,
  },
});
