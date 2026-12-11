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
}

export function Header({ title, onBack, leftIcon, rightIcon, onLeftPress, onRightPress }: HeaderProps) {
  const colors = useBrisaColors();

  return (
    <View style={[styles.container, { borderColor: colors.cardBorder, backgroundColor: colors.background }]}>
      <View style={styles.side}>
        {(onBack || leftIcon) && (
          <Pressable accessibilityRole="button" accessibilityLabel={onBack ? 'Voltar' : undefined} onPress={onBack ?? onLeftPress} style={styles.iconButton}>
            {leftIcon ?? <Feather name="arrow-left" size={22} color={colors.accent} />}
          </Pressable>
        )}
      </View>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      <View style={styles.side}>
        {rightIcon && <Pressable accessibilityRole="button" onPress={onRightPress} style={styles.iconButton}>{rightIcon}</Pressable>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 4, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontSize: 20, fontFamily: typography.semibold, textAlign: 'center', flex: 1, paddingVertical: 7 },
  side: { width: 48, alignItems: 'center' },
  iconButton: { minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
});
