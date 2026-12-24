import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useBrisaColors, useBrisaTokens } from '../services/brisaPreferences';

/**
 * Fundo contínuo do Brisa: degradê roxo suave que sobe até o topo absoluto da tela
 * (sem faixas nem cortes sob a barra de status), unificando todas as abas e subtelas.
 */
export function BrisaScreen({
  children,
  edges = ['top', 'left', 'right', 'bottom'],
  style,
}: {
  children: ReactNode;
  edges?: readonly Edge[];
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  return (
    <SafeAreaView edges={edges} style={[styles.screen, { backgroundColor: colors.background }, style]}>
      <LinearGradient
        pointerEvents="none"
        colors={[...tokens.screenGradient]}
        locations={[...tokens.screenLocations]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
});
