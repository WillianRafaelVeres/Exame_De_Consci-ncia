import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { theme } from '../../src/constants/theme';
import { PinInput } from '../../src/components/PinInput';
import { Numpad } from '../../src/components/Numpad';
import { Button } from '../../src/components/Button';
import { BrandMark } from '../../src/components/BrandMark';
import { Header } from '../../src/components/Header';
import { useReducedMotion } from '../../src/hooks/useReducedMotion';
import { BreviarioLanguageOptions, ReadingSizeOptions } from '../../src/components/PreferenceScreens';
import { ReadingText } from '../../src/components/ReadingText';
import { BRISA_VERSE, BRISA_VERSE_REFERENCE } from '../../src/content/brisaVerse';
import { typography } from '../../src/constants/typography';
import { useBrisaColors, useBrisaPreferences } from '../../src/services/brisaPreferences';
import { READING_MODES, useBreviarioPrefs } from '../../src/breviario/ui/prefs';
import { AutoLockMinutes, useVaultAuth } from '../../src/context/VaultAuthContext';
import {
  applyDownloadedUpdate,
  checkAndDownloadUpdate,
  getUpdateInfo,
} from '../../src/services/appUpdates';

const AUTO_LOCK_OPTIONS: { value: AutoLockMinutes; label: string }[] = [
  { value: 0, label: 'Ao ir para segundo plano' },
  { value: 1, label: 'Após 1 minuto de inatividade' },
  { value: 5, label: 'Após 5 minutos de inatividade' },
  { value: 15, label: 'Após 15 minutos de inatividade' },
];

const PIN_LENGTH = 6;

type VaultPinFlowMode = 'create' | 'change_old' | 'change_new' | 'change_confirm';

const APPEARANCE = [
  { value: 'dark', label: 'Escuro' },
  { value: 'paper', label: 'Claro (Papel)' },
  { value: 'system', label: 'Automático' },
] as const;
type Detail = 'language' | 'size' | 'appearance' | 'about';

export default function SettingsScreen() {
  const router = useRouter();
  const { reduced } = useReducedMotion();
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const { preferences, update } = useBrisaPreferences();
  const [{ mode, fontScale }] = useBreviarioPrefs();
  const [detail, setDetail] = useState<Detail | null>(null);
  const toggleDetail = (next: Detail) => setDetail(detail === next ? null : next);
  const showSaveError = () => Alert.alert('Não foi possível salvar', 'Tente novamente.');
  const {
    hasVaultPin,
    vaultUnlocked,
    vaultError,
    lockVault,
    autoLockMinutes: vaultAutoLockMinutes,
    setAutoLockMinutes: setVaultAutoLockMinutes,
    createVaultPin,
    changeVaultPin,
    vaultBiometricEnabled,
    biometricAvailable,
    enableVaultBiometric,
    disableVaultBiometric,
    refreshBiometricState,
  } = useVaultAuth();

  const [showVaultPinFlow, setShowVaultPinFlow] = useState(false);
  const [vaultFlowMode, setVaultFlowMode] =
    useState<VaultPinFlowMode>('create');
  const [vaultPin, setVaultPin] = useState('');
  const [vaultOldPin, setVaultOldPin] = useState('');
  const [vaultConfirmPin, setVaultConfirmPin] = useState('');
  const [vaultPinError, setVaultPinError] = useState('');
  const [vaultPinLoading, setVaultPinLoading] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const updateInfo = getUpdateInfo();
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  useEffect(() => {
    refreshBiometricState();
  }, [refreshBiometricState]);

  const currentFlowPin =
    vaultFlowMode === 'change_old'
      ? vaultOldPin
      : vaultFlowMode === 'change_confirm'
      ? vaultConfirmPin
      : vaultPin;

  const resetVaultPinState = () => {
    setVaultPin('');
    setVaultOldPin('');
    setVaultConfirmPin('');
    setVaultPinError('');
    setVaultPinLoading(false);
  };

  const openCreateVaultPin = () => {
    setVaultFlowMode('create');
    resetVaultPinState();
    setShowVaultPinFlow(true);
  };

  const openChangeVaultPin = () => {
    setVaultFlowMode('change_old');
    resetVaultPinState();
    setShowVaultPinFlow(true);
  };

  const handleVaultDigit = (digit: string) => {
    if (vaultPinLoading) return;
    setVaultPinError('');

    const append = (current: string, setter: (v: string) => void) => {
      if (current.length >= PIN_LENGTH) return;
      const next = current + digit;
      setter(next);
      if (next.length === PIN_LENGTH) {
        setTimeout(() => handleVaultPinComplete(next), 150);
      }
    };

    if (vaultFlowMode === 'change_old') {
      append(vaultOldPin, setVaultOldPin);
    } else if (vaultFlowMode === 'change_confirm') {
      append(vaultConfirmPin, setVaultConfirmPin);
    } else {
      append(vaultPin, setVaultPin);
    }
  };

  const handleVaultDelete = () => {
    if (vaultPinLoading) return;
    setVaultPinError('');
    if (vaultFlowMode === 'change_old') {
      setVaultOldPin((pin) => pin.slice(0, -1));
    } else if (vaultFlowMode === 'change_confirm') {
      setVaultConfirmPin((pin) => pin.slice(0, -1));
    } else {
      setVaultPin((pin) => pin.slice(0, -1));
    }
  };

  const handleVaultPinComplete = async (completedPin: string) => {
    setVaultPinLoading(true);
    try {
      if (vaultFlowMode === 'create') {
        const result = await createVaultPin(completedPin);
        if (result.success) {
          setShowVaultPinFlow(false);
          Alert.alert(
            'PIN do Cofre criado',
            'Registros e preparacao para confissao agora ficam protegidos pelo PIN do Cofre.'
          );
        } else {
          setVaultPinError(result.error ?? 'Erro ao criar PIN.');
          setVaultPin('');
        }
      } else if (vaultFlowMode === 'change_old') {
        setVaultOldPin(completedPin);
        setVaultFlowMode('change_new');
        setVaultPin('');
      } else if (vaultFlowMode === 'change_new') {
        setVaultPin(completedPin);
        setVaultFlowMode('change_confirm');
        setVaultConfirmPin('');
      } else if (vaultFlowMode === 'change_confirm') {
        if (completedPin !== vaultPin) {
          setVaultPinError('Os PINs nao coincidem. Tente novamente.');
          setVaultFlowMode('change_new');
          setVaultPin('');
          setVaultConfirmPin('');
          return;
        }
        const result = await changeVaultPin(vaultOldPin, vaultPin);
        if (result.success) {
          setShowVaultPinFlow(false);
          Alert.alert('PIN do Cofre alterado', 'O novo PIN foi salvo.');
        } else {
          setVaultPinError(result.error ?? 'Erro ao alterar PIN.');
          setVaultFlowMode('change_old');
          setVaultOldPin('');
          setVaultPin('');
          setVaultConfirmPin('');
        }
      }
    } finally {
      setVaultPinLoading(false);
    }
  };

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const result = await checkAndDownloadUpdate();
      if (result.status === 'unavailable') {
        Alert.alert(
          'Atualizações indisponiveis',
          'A atualizacao automatica funciona apenas no app instalado (APK), nao no Expo Go.'
        );
      } else if (result.status === 'up-to-date') {
        Alert.alert('Tudo certo', 'Voce ja esta na versao mais recente.');
      } else if (result.status === 'downloaded') {
        Alert.alert(
          'Atualização pronta',
          'Reiniciar agora para aplicar a nova versao?',
          [
            { text: 'Depois', style: 'cancel' },
            {
              text: 'Reiniciar',
              onPress: () => {
                applyDownloadedUpdate().catch((error) =>
                  console.error('Erro ao aplicar atualizacao:', error)
                );
              },
            },
          ]
        );
      } else {
        Alert.alert(
          'Não foi possível verificar',
          'Confira sua conexao com a internet e tente novamente.'
        );
      }
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleLockVault = () => {
    lockVault();
    Alert.alert('Registros bloqueados', 'O Cofre foi bloqueado.');
  };

  const handleBiometricChange = async (enabled: boolean) => {
    if (!enabled) {
      await disableVaultBiometric();
      Alert.alert('Digital desativada', 'O Cofre abrira apenas com o PIN.');
      return;
    }

    const result = await enableVaultBiometric();
    if (result.success) {
      Alert.alert('Digital ativada', 'Voce podera abrir o Cofre com a digital.');
    } else {
      Alert.alert('Não foi possível ativar', result.error ?? 'Tente novamente.');
    }
  };

  const flowTitle = {
    create: 'Criar PIN do Cofre',
    change_old: 'PIN atual do Cofre',
    change_new: 'Novo PIN do Cofre',
    change_confirm: 'Confirmar novo PIN',
  }[vaultFlowMode];

  const flowSubtitle = {
    create: 'Escolha 6 dígitos para proteger Registros e Confissão.',
    change_old: 'Digite seu PIN do Cofre atual.',
    change_new: 'Escolha o novo PIN do Cofre.',
    change_confirm: 'Confirme o novo PIN do Cofre.',
  }[vaultFlowMode];

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Ajustes" onBack={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
      }} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {vaultError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{vaultError}</Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Exame de consciência</Text>
          <SettingsRow icon="user" label="Estilo de vida" onPress={() => router.push('/preferencias/estilo-de-vida')} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Preferências litúrgicas</Text>
          <SettingsRow
            icon="calendar"
            label="Calendário e Rosário"
            value={(preferences.calendar === 'current' ? 'Romano atual (Brasil)' : '1962') + ' · ' + preferences.rosaryGroups + ' grupos'}
            onPress={() => router.push('/preferencias/calendario-e-rosario')}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Leitura e aparência</Text>
          <SettingsRow
            icon="globe" label="Idioma do Breviário"
            value={READING_MODES.find((item) => item.key === mode)?.label}
            expanded={detail === 'language'} onPress={() => toggleDetail('language')}
          />
          {detail === 'language' && <View style={styles.prefsPanel}>
            <BreviarioLanguageOptions />
            <Text style={styles.infoCardText}>As traduções do Ofício incluem trechos em revisão.</Text>
          </View>}
          <SettingsRow
            icon="type" label="Tamanho do texto"
            value={String(Math.round(17 * fontScale))}
            expanded={detail === 'size'} onPress={() => toggleDetail('size')}
          />
          {detail === 'size' && <View style={styles.prefsPanel}><ReadingSizeOptions /></View>}
          <SettingsRow
            icon="sun" label="Aparência"
            value={APPEARANCE.find((item) => item.value === preferences.appearance)?.label}
            expanded={detail === 'appearance'} onPress={() => toggleDetail('appearance')}
          />
          {detail === 'appearance' && <View style={styles.prefsPanel}>
            {APPEARANCE.map((option) => (
              <TouchableOpacity
                key={option.value}
                accessibilityRole="radio"
                aria-checked={preferences.appearance === option.value}
                accessibilityState={{ checked: preferences.appearance === option.value }}
                onPress={() => void update({ appearance: option.value }).catch(showSaveError)}
                style={styles.radioRow}
              >
                <Feather name={preferences.appearance === option.value ? 'check-circle' : 'circle'} color={colors.accent} size={20} />
                <Text style={styles.radioLabel}>{option.label}</Text>
              </TouchableOpacity>
            ))}
            <View style={styles.switchRow}>
              <Text style={[styles.switchLabel, styles.switchText]}>Reduzir movimento</Text>
              <Switch
                accessibilityLabel="Reduzir movimento"
                value={preferences.reduceMotion}
                onValueChange={(reduceMotion) => void update({ reduceMotion }).catch(showSaveError)}
                trackColor={{ false: colors.cardBorder, true: colors.accentDark }}
              />
            </View>
          </View>}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Privacidade dos registros</Text>

          <View style={styles.infoCard}>
            <Feather name="shield" size={16} color={colors.accent} />
            <Text style={styles.infoCardText}>
              Use o PIN do Cofre para abrir os registros e preparar a confissão. Você também pode usar a digital, se disponível.
            </Text>
          </View>

          {!hasVaultPin ? (
            <SettingsRow
              icon="lock"
              label="Criar PIN do Cofre"
              onPress={openCreateVaultPin}
              accent
            />
          ) : (
            <SettingsRow
              icon="refresh-cw"
              label="Alterar PIN do Cofre"
              onPress={openChangeVaultPin}
            />
          )}

          {hasVaultPin && (
            <View style={styles.switchRow}>
              <View style={styles.switchText}>
                <Text style={styles.switchLabel}>Abrir Cofre com digital</Text>
                <Text style={styles.switchSub}>
                  {biometricAvailable
                    ? 'Disponível para este aparelho.'
                    : 'Cadastre uma digital no aparelho para ativar.'}
                </Text>
              </View>
              <Switch
                value={vaultBiometricEnabled}
                onValueChange={handleBiometricChange}
                disabled={!biometricAvailable}
                trackColor={{
                  false: colors.cardBorder,
                  true: colors.accentDark,
                }}
                thumbColor={
                  vaultBiometricEnabled ? colors.accent : colors.textMuted
                }
              />
            </View>
          )}

          {hasVaultPin && (
            <SettingsRow
              icon="lock"
              label={vaultUnlocked ? 'Bloquear registros agora' : 'Registros já estão bloqueados'}
              onPress={handleLockVault}
              danger={vaultUnlocked}
            />
          )}

          {hasVaultPin && (
            <>
              <Text style={styles.subSectionLabel}>
                Bloquear o Cofre automaticamente
              </Text>
              {AUTO_LOCK_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.value}
                  style={styles.radioRow}
                  onPress={() => setVaultAutoLockMinutes(opt.value)}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.radioCircle,
                      vaultAutoLockMinutes === opt.value && styles.radioCircleActive,
                    ]}
                  >
                    {vaultAutoLockMinutes === opt.value && (
                      <View style={styles.radioDot} />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.radioLabel,
                      vaultAutoLockMinutes === opt.value && styles.radioLabelActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Sobre</Text>
          <SettingsRow icon="info" label="Sobre o Brisa" expanded={detail === 'about'} onPress={() => toggleDetail('about')} />
          {detail === 'about' && <View style={styles.aboutCard}>
            <BrandMark background={colors.card} />
            <Text style={styles.aboutSub}>Versão {appVersion} · Unum Tecnologia</Text>
            <ReadingText prayer>{BRISA_VERSE}</ReadingText>
            <Text style={styles.aboutSub}>{BRISA_VERSE_REFERENCE}</Text>
            <Text style={styles.aboutText}>No monte Horeb, Elias reconhece a presença de Deus no murmúrio de uma brisa suave.</Text>
          </View>}
          <SettingsRow
            icon="download-cloud"
            label={checkingUpdate ? 'Verificando…' : 'Verificar atualizações'}
            value={updateInfo.enabled ? undefined : 'Indisponível neste canal'}
            onPress={handleCheckUpdate}
          />
        </View>
      </ScrollView>

      <Modal
        visible={showVaultPinFlow}
        animationType={reduced ? 'none' : 'fade'}
        transparent
        statusBarTranslucent
      >
        <View style={styles.modalOverlay}>
          <SafeAreaView style={styles.modalSheet}>
            <View style={styles.modalHandle} />

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowVaultPinFlow(false)}
            >
              <Feather name="x" size={22} color={colors.textMuted} />
            </TouchableOpacity>

            <View style={styles.modalIconRow}>
              <View style={styles.iconCircle}>
                <Feather name="lock" size={26} color={colors.accent} />
              </View>
            </View>

            <Text style={styles.modalTitle}>{flowTitle}</Text>
            <Text style={styles.modalSubtitle}>{flowSubtitle}</Text>

            <View style={styles.modalPinRow}>
              <PinInput length={PIN_LENGTH} filled={currentFlowPin.length} />
            </View>

            {vaultPinError !== '' && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{vaultPinError}</Text>
              </View>
            )}

            <Numpad
              onPress={handleVaultDigit}
              onDelete={handleVaultDelete}
              disabled={vaultPinLoading}
            />

            <Button
              title="Cancelar"
              variant="ghost"
              onPress={() => setShowVaultPinFlow(false)}
              style={styles.modalCancelBtn}
            />
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function SettingsRow({
  icon,
  label,
  value,
  expanded,
  onPress,
  accent,
  danger,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  value?: string;
  expanded?: boolean;
  onPress: () => void;
  accent?: boolean;
  danger?: boolean;
}) {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const color = danger ? colors.error : accent ? colors.accent : colors.textPrimary;

  return (
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <Feather name={icon} size={19} color={colors.accent} />
      <View style={styles.switchText}>
        <Text style={[styles.rowLabel, { color }]}>{label}</Text>
        {value && <Text style={styles.rowValue}>{value}</Text>}
      </View>
      <Feather name={expanded ? 'chevron-up' : expanded === false ? 'chevron-down' : 'chevron-right'} size={19} color={colors.accent} />
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  scrollContent: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
  },
  section: { marginBottom: 20 },
  prefsPanel: { marginBottom: 8, paddingHorizontal: 7 },
  rowValue: { color: colors.purpleSoft, fontFamily: typography.interface, fontSize: 13, marginTop: 3 },
  sectionLabel: {
    fontSize: theme.fontSize.xs,
    color: colors.accent,
    fontWeight: '700',
    letterSpacing: 1,
    fontFamily: typography.bold,
    marginBottom: theme.spacing.sm,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  infoCardText: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  rowLabel: {
    fontSize: 15,
    fontFamily: typography.semibold,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  switchText: {
    flex: 1,
  },
  switchLabel: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  switchSub: {
    color: colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
    lineHeight: 16,
  },
  subSectionLabel: {
    fontSize: theme.fontSize.sm,
    color: colors.textMuted,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    fontStyle: 'italic',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: colors.accent,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
  },
  radioLabel: {
    fontSize: theme.fontSize.sm,
    color: colors.textSecondary,
    flex: 1,
  },
  radioLabelActive: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  aboutCard: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
  },
  aboutSub: {
    fontSize: theme.fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
    marginBottom: theme.spacing.sm,
  },
  aboutText: {
    fontSize: theme.fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    borderTopWidth: 1,
    borderColor: colors.cardBorder,
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingBottom: 32,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: colors.textMuted,
    borderRadius: 2,
    marginTop: theme.spacing.sm,
    opacity: 0.4,
  },
  modalCloseBtn: {
    alignSelf: 'flex-end',
    padding: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  modalIconRow: { marginBottom: theme.spacing.md },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: theme.fontSize.lg,
    color: colors.textPrimary,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: theme.spacing.xs,
  },
  modalSubtitle: {
    fontSize: theme.fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: theme.spacing.md,
    maxWidth: 280,
  },
  modalPinRow: { marginBottom: theme.spacing.md },
  errorBox: {
    backgroundColor: colors.error + '1A',
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    borderWidth: 1,
    borderColor: colors.error + '55',
    alignSelf: 'stretch',
  },
  errorText: {
    color: colors.error,
    fontSize: theme.fontSize.sm,
    textAlign: 'center',
  },
  modalCancelBtn: { marginTop: theme.spacing.md },
});
