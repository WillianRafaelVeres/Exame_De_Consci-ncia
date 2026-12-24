import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { typography } from '../constants/typography';
import { useBrisaColors, useBrisaTokens } from '../services/brisaPreferences';

interface HeaderProps {
  title: string;
  onBack?: () => void;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onLeftPress?: () => void;
  onRightPress?: () => void;
  subtitle?: string;
  rightLabel?: string;
  rightText?: string; // ação escrita no canto direito
}

export function Header({
  title,
  onBack,
  leftIcon,
  rightIcon,
  onLeftPress,
  onRightPress,
  subtitle,
  rightText,
  rightLabel,
}: HeaderProps) {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();

  return (
    <View testID="brisa-screen-header" style={styles.container}>
      <View style={[styles.side, rightText ? [styles.wideSide, styles.leftSide] : null]}>
        {(onBack || leftIcon) && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={onBack ? 'Voltar' : undefined}
            onPress={onBack ?? onLeftPress}
            style={({ pressed }) => [
              styles.circleButton,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
              pressed && styles.pressed,
            ]}
          >
            {leftIcon ?? <Feather name="arrow-left" size={20} color={colors.accent} />}
          </Pressable>
        )}
      </View>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.5} style={[styles.title, { color: colors.textPrimary }]}>
          {title}
        </Text>
        {subtitle && (
          <Text numberOfLines={1} style={[styles.subtitle, { color: colors.textSecondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
      <View style={[styles.side, styles.rightSide, rightText ? styles.wideSide : null]}>
        {rightIcon && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={rightLabel ?? rightText}
            onPress={onRightPress}
            style={({ pressed }) => [
              styles.circleButton,
              { backgroundColor: colors.card, borderColor: colors.cardBorder },
              pressed && styles.pressed,
            ]}
          >
            {rightIcon}
          </Pressable>
        )}
        {!rightIcon && rightText && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={rightLabel ?? rightText}
            onPress={onRightPress}
            style={({ pressed }) => [
              styles.pillButton,
              { backgroundColor: colors.card, borderColor: tokens.goldBorder },
              pressed && styles.pressed,
            ]}
          >
            <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={[styles.rightText, { color: colors.accent }]}>
              {rightText}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 4,
    minHeight: 54,
    backgroundColor: 'transparent',
  },
  titleBlock: { flex: 1, minWidth: 0, paddingVertical: 4, paddingHorizontal: 4 },
  title: { fontSize: 18, fontFamily: typography.bold, textAlign: 'center' },
  subtitle: { fontSize: 12, fontFamily: typography.interface, textAlign: 'center', marginTop: 1 },
  side: { width: 48, alignItems: 'flex-start', justifyContent: 'center' },
  rightSide: { alignItems: 'flex-end' },
  wideSide: { width: 92 },
  leftSide: { alignItems: 'flex-start' },
  circleButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pillButton: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rightText: { fontSize: 13, fontFamily: typography.semibold },
  pressed: { opacity: 0.72 },
});
