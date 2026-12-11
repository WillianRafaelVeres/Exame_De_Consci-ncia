import React, { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../constants/theme';
import { useBrisaColors } from '../services/brisaPreferences';
import { PinInput } from './PinInput';
import { Numpad } from './Numpad';
import { Button } from './Button';
import { useVaultAuth } from '../context/VaultAuthContext';

const PIN_LENGTH = 6;
const MAX_ATTEMPTS = 5;

type SetupStep = 'enter' | 'confirm';

interface VaultLockScreenProps {
  onBack?: () => void;
}

export function VaultLockScreen({ onBack }: VaultLockScreenProps) {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const {
    hasVaultPin,
    vaultError,
    clearVaultError,
    unlockVaultWithPin,
    unlockVaultWithBiometric,
    createVaultPin,
    vaultBiometricEnabled,
    biometricAvailable,
  } = useVaultAuth();

  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [setupStep, setSetupStep] = useState<SetupStep>('enter');
  const [error, setError] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [loading, setLoading] = useState(false);

  const isCreating = !hasVaultPin;
  const blocked = attempts >= MAX_ATTEMPTS;
  const canUseBiometric =
    !isCreating && vaultBiometricEnabled && biometricAvailable;

  const currentFilled = isCreating
    ? setupStep === 'enter'
      ? pin.length
      : confirmPin.length
    : pin.length;

  const handleDigit = (digit: string) => {
    if (blocked || loading) return;
    setError('');
    clearVaultError();
    isCreating ? handleSetupDigit(digit) : handleUnlockDigit(digit);
  };

  const handleDelete = () => {
    if (blocked || loading) return;
    setError('');
    clearVaultError();
    if (isCreating) {
      setupStep === 'enter'
        ? setPin((value) => value.slice(0, -1))
        : setConfirmPin((value) => value.slice(0, -1));
    } else {
      setPin((value) => value.slice(0, -1));
    }
  };

  const handleUnlockDigit = (digit: string) => {
    if (pin.length >= PIN_LENGTH) return;
    const next = pin + digit;
    setPin(next);
    if (next.length === PIN_LENGTH) {
      setTimeout(() => attemptUnlock(next), 150);
    }
  };

  const handleSetupDigit = (digit: string) => {
    const current = setupStep === 'enter' ? pin : confirmPin;
    if (current.length >= PIN_LENGTH) return;
    const next = current + digit;
    if (setupStep === 'enter') {
      setPin(next);
      if (next.length === PIN_LENGTH) {
        setTimeout(() => setSetupStep('confirm'), 150);
      }
    } else {
      setConfirmPin(next);
      if (next.length === PIN_LENGTH) {
        setTimeout(() => finalizeSetup(next), 150);
      }
    }
  };

  const attemptUnlock = async (value: string) => {
    setLoading(true);
    try {
      const success = await unlockVaultWithPin(value);
      if (!success) {
        const next = attempts + 1;
        setAttempts(next);
        setPin('');
        setError(
          next >= MAX_ATTEMPTS
            ? 'Muitas tentativas incorretas. Feche e reabra o aplicativo para tentar novamente.'
            : `PIN do Cofre incorreto. Tentativa ${next} de ${MAX_ATTEMPTS}.`
        );
      }
    } catch (err) {
      console.error('Erro ao verificar PIN do Cofre:', err);
      setPin('');
      setError('Nao foi possivel verificar o PIN do Cofre. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const finalizeSetup = async (confirmValue: string) => {
    if (pin !== confirmValue) {
      setError('Os PINs nao coincidem. Tente novamente.');
      setSetupStep('enter');
      setPin('');
      setConfirmPin('');
      return;
    }
    setLoading(true);
    try {
      const result = await createVaultPin(pin);
      if (result.success) {
        await unlockVaultWithPin(pin);
      } else {
        setError(result.error ?? 'Erro ao criar o PIN do Cofre.');
        setSetupStep('enter');
        setPin('');
        setConfirmPin('');
      }
    } catch (err) {
      console.error('Erro ao finalizar PIN do Cofre:', err);
      setError('Nao foi possivel criar o PIN do Cofre. Tente novamente.');
      setSetupStep('enter');
      setPin('');
      setConfirmPin('');
    } finally {
      setLoading(false);
    }
  };

  const handleBackSetup = () => {
    setSetupStep('enter');
    setPin('');
    setConfirmPin('');
    setError('');
  };

  const attemptBiometric = async () => {
    if (!canUseBiometric || loading) return;
    setLoading(true);
    setError('');
    clearVaultError();
    try {
      const success = await unlockVaultWithBiometric();
      if (!success) {
        setError('Digital nao reconhecida. Use o PIN do Cofre.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.iconRow}>
          <View style={styles.iconCircle}>
            <Feather name="lock" size={32} color={colors.accent} />
          </View>
        </View>

        <Text style={styles.title}>Area reservada</Text>

        <Text style={styles.subtitle}>
          {isCreating
            ? setupStep === 'enter'
              ? 'Esta parte guarda suas anotacoes mais pessoais.\nCrie um PIN do Cofre de 6 digitos.'
              : 'Confirme o PIN do Cofre para garantir que anotou corretamente.'
            : 'Para ver os registros, digite o PIN do Cofre.'}
        </Text>

        {isCreating && (
          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>
              {setupStep === 'enter'
                ? 'Criar PIN do Cofre'
                : 'Confirmar PIN do Cofre'}
            </Text>
          </View>
        )}

        <View style={styles.pinRow}>
          <PinInput length={PIN_LENGTH} filled={currentFilled} />
        </View>

        {(vaultError || error !== '') && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{vaultError ?? error}</Text>
          </View>
        )}

        {loading && <Text style={styles.loadingText}>Verificando...</Text>}

        {canUseBiometric && (
          <TouchableOpacity
            style={styles.biometricButton}
            onPress={attemptBiometric}
            disabled={loading}
            activeOpacity={0.78}
          >
            <MaterialCommunityIcons
              name="fingerprint"
              size={18}
              color={colors.onAccent}
            />
            <Text style={styles.biometricButtonText}>Abrir com digital</Text>
          </TouchableOpacity>
        )}

        <View style={styles.pinOnlyRow}>
          <Feather
            name="eye-off"
            size={13}
            color={colors.textMuted}
            style={{ marginRight: 5 }}
          />
          <Text style={styles.pinOnlyText}>
            O Cofre protege apenas Registros e Confissao.
          </Text>
        </View>

        <View style={styles.numpadWrapper}>
          <Numpad
            onPress={handleDigit}
            onDelete={handleDelete}
            disabled={blocked || loading}
          />
        </View>

        <View style={styles.buttonsRow}>
          {isCreating && setupStep === 'confirm' && (
            <Button
              title="Voltar ao inicio"
              variant="ghost"
              onPress={handleBackSetup}
              style={styles.linkButton}
            />
          )}
          {onBack && (
            <Button
              title="Voltar"
              variant="ghost"
              onPress={onBack}
              style={styles.linkButton}
            />
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: theme.spacing.xl,
    paddingHorizontal: theme.spacing.md,
  },
  iconRow: {
    marginBottom: theme.spacing.lg,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: theme.fontSize.xl,
    color: colors.textPrimary,
    fontWeight: '600',
    marginBottom: theme.spacing.sm,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: theme.fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: theme.spacing.lg,
    maxWidth: 300,
  },
  stepBadge: {
    backgroundColor: colors.accent + '1A',
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderWidth: 1,
    borderColor: colors.accent + '55',
    marginBottom: theme.spacing.md,
  },
  stepBadgeText: {
    color: colors.accent,
    fontSize: theme.fontSize.sm,
    fontWeight: '600',
  },
  pinRow: {
    marginBottom: theme.spacing.md,
  },
  errorBox: {
    backgroundColor: colors.error + '1A',
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: colors.error + '55',
    alignSelf: 'stretch',
    marginHorizontal: theme.spacing.md,
  },
  errorText: {
    color: colors.error,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
    lineHeight: 18,
  },
  loadingText: {
    color: colors.textMuted,
    fontSize: theme.fontSize.sm,
    fontStyle: 'italic',
    marginBottom: theme.spacing.sm,
  },
  biometricButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    backgroundColor: colors.accent,
    borderRadius: 22,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  biometricButtonText: {
    color: colors.onAccent,
    fontSize: theme.fontSize.sm,
    fontWeight: '800',
  },
  pinOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  pinOnlyText: {
    fontSize: theme.fontSize.xs,
    color: colors.textMuted,
    fontStyle: 'italic',
  },
  numpadWrapper: {
    width: '100%',
  },
  buttonsRow: {
    marginTop: theme.spacing.md,
    alignItems: 'center',
    width: '100%',
  },
  linkButton: {
    marginVertical: theme.spacing.xs,
  },
});
