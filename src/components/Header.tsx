import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { typography } from '../constants/typography';
import { useBrisaColors } from '../services/brisaPreferences';

interface HeaderProps {
  title: string;
  onBack?: () => void;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  onLeftPress?: () => void;
  onRightPress?: () => void;
  subtitle?: string;
  rightText?: string; // ação escrita no canto direito
}

export function Header({ title, onBack, leftIcon, rightIcon, onLeftPress, onRightPress, subtitle, rightText }: HeaderProps) {
  const colors = useBrisaColors();

  return (
    <View style={[styles.container, { borderColor: colors.cardBorder, backgroundColor: colors.background }]}>
      <View style={[styles.side, rightText ? styles.wideSide : null]}>
        {(onBack || leftIcon) && (
          <Pressable accessibilityRole="button" accessibilityLabel={onBack ? 'Voltar' : undefined} onPress={onBack ?? onLeftPress} style={styles.iconButton}>
            {leftIcon ?? <Feather name="arrow-left" size={22} color={colors.accent} />}
          </Pressable>
        )}
      </View>
      <View style={styles.titleBlock}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
        {subtitle && <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text>}
      </View>
      <View style={[styles.side, rightText ? styles.wideSide : null]}>
        {(rightIcon || rightText) && (
          <Pressable accessibilityRole="button" onPress={onRightPress} style={styles.iconButton}>
            {rightIcon ?? <Text style={[styles.rightText, { color: colors.accent }]}>{rightText}</Text>}
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  titleBlock: { flex: 1, paddingVertical: 7 },
  title: { fontSize: 20, fontFamily: typography.semibold, textAlign: 'center' },
  subtitle: { fontSize: 13, fontFamily: typography.interface, textAlign: 'center' },
  side: { width: 48, alignItems: 'center' },
  wideSide: { width: 92 },
  rightText: { fontSize: 14, fontFamily: typography.semibold },
  iconButton: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
});
