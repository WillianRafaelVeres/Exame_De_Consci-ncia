import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { AppErrorBoundary } from '../src/components/AppErrorBoundary';
import { Button } from '../src/components/Button';
import { StartupPresentation } from '../src/components/StartupPresentation';
import { VaultAuthProvider } from '../src/context/VaultAuthContext';
import { useAutoUpdate } from '../src/hooks/useAutoUpdate';
import { useBrisaFonts } from '../src/hooks/useBrisaFonts';
import { useDatabase } from '../src/hooks/useDatabase';
import { useReducedMotion } from '../src/hooks/useReducedMotion';
import { useBrisaAppearance, useBrisaColors, useBrisaPreferences } from '../src/services/brisaPreferences';
import { typography } from '../src/constants/typography';

const STARTUP_TIMEOUT_MS = 15000;

function InitializeDatabase({ children }: { children: ReactNode }) {
  const { initializeDatabase } = useDatabase();
  const colors = useBrisaColors();
  const [initializing, setInitializing] = useState(true);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    let timeout: ReturnType<typeof setTimeout>;
    setInitializing(true);
    setStartupError(null);
    const deadline = new Promise<never>((_, reject) => {
      timeout = setTimeout(() => reject(new Error('Tempo excedido ao preparar os dados locais.')), STARTUP_TIMEOUT_MS);
    });

    Promise.race([initializeDatabase(), deadline])
      .catch((error: unknown) => {
        if (!active) return;
        const detail = __DEV__ && error instanceof Error ? '\n' + error.message : '';
        setStartupError('Não foi possível carregar os dados locais.' + detail);
      })
      .finally(() => {
        clearTimeout(timeout);
        if (active) setInitializing(false);
      });

    return () => { active = false; clearTimeout(timeout); };
  }, [initializeDatabase, retryKey]);

  if (initializing) return <Loading />;
  if (startupError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={[styles.message, { color: colors.textPrimary }]}>{startupError}</Text>
        <Button title="Tentar novamente" onPress={() => setRetryKey((value) => value + 1)} />
      </View>
    );
  }
  return children;
}

function Loading() {
  const colors = useBrisaColors();
  return (
    <View style={[styles.center, { backgroundColor: colors.background }]}>
      <ActivityIndicator accessibilityLabel="Preparando o Brisa" color={colors.accent} size="large" />
    </View>
  );
}

function BrisaNavigator() {
  const router = useRouter();
  const colors = useBrisaColors();
  const appearance = useBrisaAppearance();
  const { preferences, ready } = useBrisaPreferences();
  const { reduced, ready: motionReady } = useReducedMotion();
  const [fontsReady, fontError] = useBrisaFonts();
  const [showPresentation, setShowPresentation] = useState(true);
  const dismissPresentation = useCallback(() => setShowPresentation(false), []);
  const continueOpening = useCallback(() => {
    if (!preferences.onboardingComplete) router.replace('/preferencias/primeira-abertura');
  }, [preferences.onboardingComplete, router]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={showPresentation || appearance === 'dark' ? 'light' : 'dark'} />
      <View
        style={{ flex: 1 }}
        accessibilityElementsHidden={showPresentation}
        importantForAccessibility={showPresentation ? 'no-hide-descendants' : 'auto'}
        pointerEvents={showPresentation ? 'none' : 'auto'}
      >
        <Stack screenOptions={{
          headerShown: false,
          animation: reduced ? 'none' : 'fade',
          contentStyle: { backgroundColor: colors.background },
        }} />
      </View>
      {showPresentation && (
        ready && motionReady && (fontsReady || fontError)
          ? <StartupPresentation reduced={reduced} onContinue={continueOpening} onDismiss={dismissPresentation} />
          : <View style={StyleSheet.absoluteFill}><Loading /></View>
      )}
    </View>
  );
}

export default function RootLayout() {
  useAutoUpdate();
  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <InitializeDatabase>
          <VaultAuthProvider>
            <BrisaNavigator />
          </VaultAuthProvider>
        </InitializeDatabase>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16 },
  message: { textAlign: 'center', fontSize: 16, fontFamily: typography.interface },
});
