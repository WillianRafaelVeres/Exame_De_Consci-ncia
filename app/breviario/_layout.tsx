import { Stack } from 'expo-router';
import { useBrisaColors } from '../../src/services/brisaPreferences';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';

export default function BreviarioLayout() {
  const colors = useBrisaColors();
  const { reduced } = useReducedMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'none' : 'fade',
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
