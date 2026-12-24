import { Stack } from 'expo-router';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';
import { useBrisaColors } from '../../src/services/brisaPreferences';

export const unstable_settings = { initialRouteName: 'index' };

export default function HomeStack() {
  const colors = useBrisaColors();
  const { reduced } = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'none' : 'fade',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="exam" />
      <Stack.Screen name="rosary-groups" />
      <Stack.Screen name="rosary" />
      <Stack.Screen name="prayers" />
      <Stack.Screen name="breviario" />
      <Stack.Screen name="liturgy" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="guide" />
      <Stack.Screen name="sins" />
    </Stack>
  );
}
