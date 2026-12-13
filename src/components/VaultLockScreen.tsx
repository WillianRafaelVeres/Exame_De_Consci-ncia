import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { Button } from './Button';
import { theme } from '../constants/theme';
import { typography } from '../constants/typography';
import { useVault } from '../context/VaultAuthContext';
import { BrandMark } from './BrandMark';
import { useBrisaColors } from '../services/brisaPreferences';
import { getVaultPreviewNotice } from '../vault/availability';

export function VaultLockScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  const { status, reason } = useVault();
  const notice = getVaultPreviewNotice(status, reason);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={styles.content}>
        <BrandMark />
        <View style={[styles.icon, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
          <Feather name="lock" size={28} color={colors.accent} />
        </View>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Cofre privado</Text>
        <View style={styles.notice}>
          <Text accessibilityRole="header" aria-live="polite" style={[styles.status, { color: colors.accent }]}>
            {notice.title}
          </Text>
          <Text style={[styles.message, { color: colors.textSecondary }]}>{notice.message}</Text>
        </View>
        <Button title="Voltar" variant="secondary" onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }} />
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
  notice: { gap: 6, alignItems: 'center', maxWidth: 440 },
  title: { fontFamily: typography.semibold, fontSize: theme.fontSize.xl, textAlign: 'center' },
  status: { fontFamily: typography.semibold, fontSize: theme.fontSize.md, textAlign: 'center' },
  message: { fontSize: theme.fontSize.md, textAlign: 'center' },
});
