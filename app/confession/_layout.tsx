import { Stack } from 'expo-router';
import { useBrisaColors } from '../../src/services/brisaPreferences';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';

export default function ConfessionLayout() {
  const colors = useBrisaColors();
  const { reduced } = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: reduced ? 'none' : 'fade',
      }}
    />
  );
}
