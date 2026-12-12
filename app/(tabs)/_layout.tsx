import { Stack, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../src/components/Header';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';
import { useBrisaColors } from '../../src/services/brisaPreferences';

export const unstable_settings = { initialRouteName: 'index' };

export default function HomeStack() {
  const router = useRouter();
  const colors = useBrisaColors();
  const { reduced } = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        animation: reduced ? 'none' : 'fade',
        contentStyle: { backgroundColor: colors.background },
        header: ({ options }) => (
          <SafeAreaView edges={['top']} style={{ backgroundColor: colors.background }}>
            <Header title={options.title ?? 'Brisa'} onBack={() => {
              if (router.canGoBack()) router.back();
              else router.replace('/');
            }} />
          </SafeAreaView>
        ),
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="exam" options={{ title: 'Exame' }} />
      <Stack.Screen name="rosary-groups" options={{ title: 'Terço', headerShown: false }} />
      <Stack.Screen name="rosary" options={{ title: 'Terço' }} />
      <Stack.Screen name="prayers" options={{ title: 'Orações' }} />
      <Stack.Screen name="breviario" options={{ title: 'Horas do dia' }} />
      <Stack.Screen name="liturgy" options={{ title: 'Liturgia Diária' }} />
      <Stack.Screen name="settings" options={{ headerShown: false }} />
      <Stack.Screen name="guide" options={{ title: 'Guia do exame' }} />
      <Stack.Screen name="sins" options={{ title: 'Cofre privado' }} />
    </Stack>
  );
}
