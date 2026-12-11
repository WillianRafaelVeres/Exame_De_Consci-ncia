import { Feather } from '@expo/vector-icons';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { typography } from '../constants/typography';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useBrisaColors } from '../services/brisaPreferences';
import { Button } from './Button';

type Action = { label: string; onPress: () => void };

export function CompletionModal({
  visible, title, message, primary, secondary,
}: {
  visible: boolean;
  title: string;
  message: string;
  primary: Action;
  secondary?: Action;
}) {
  const colors = useBrisaColors();
  const { reduced } = useReducedMotion();
  return (
    <Modal visible={visible} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={primary.onPress}>
      <SafeAreaView style={styles.scrim}>
        <ScrollView contentContainerStyle={styles.center} keyboardShouldPersistTaps="handled">
          <View accessibilityViewIsModal style={[styles.card, { borderColor: colors.cardBorder, backgroundColor: colors.cardElevated }]}>
            <Feather name="check-circle" color={colors.accent} size={35} />
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
            <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
            <Button title={primary.label} onPress={primary.onPress} />
            {secondary && <Button variant="secondary" title={secondary.label} onPress={secondary.onPress} />}
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: '#0009' },
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, borderWidth: 1, borderRadius: 21, padding: 24, gap: 13 },
  title: { fontFamily: typography.bold, fontSize: 22 },
  message: { fontFamily: typography.interface, fontSize: 15, marginBottom: 5 },
});
