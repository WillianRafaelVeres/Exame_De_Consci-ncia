import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '../src/components/Button';
import { typography } from '../src/constants/typography';
import { useBrisaColors } from '../src/services/brisaPreferences';

export default function NotFoundScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Página não encontrada</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>Este caminho não existe no aplicativo.</Text>
      <Button title="Voltar ao Início" onPress={() => router.replace('/')} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  title: { fontSize: 20, fontFamily: typography.semibold, textAlign: 'center' },
  subtitle: { fontSize: 16, fontFamily: typography.interface, textAlign: 'center' },
});
