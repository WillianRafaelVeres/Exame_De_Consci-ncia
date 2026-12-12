import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Button } from './Button';
import { theme } from '../constants/theme';
import { typography } from '../constants/typography';
import { useBrisaColors } from '../services/brisaPreferences';
import { VAULT_UNAVAILABLE_MESSAGE } from '../vault/availability';

export function VaultLockScreen({ onBack }: { onBack?: () => void }) {
  const colors = useBrisaColors();
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.icon, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Feather name="lock" size={28} color={colors.accent} />
        </View>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>
          Cofre privado
        </Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>
          {VAULT_UNAVAILABLE_MESSAGE}
        </Text>
        {onBack && <Button title="Voltar" variant="secondary" onPress={onBack} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
  },
  icon: {
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: theme.radius.lg,
  },
  title: { fontFamily: typography.semibold, fontSize: theme.fontSize.xl, textAlign: 'center' },
  message: { fontSize: theme.fontSize.md, maxWidth: 440, textAlign: 'center' },
});
