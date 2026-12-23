import React, { useEffect, useState } from 'react';
import {
  Alert,
  BackHandler,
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
import { useVault } from '../../src/context/VaultAuthContext';
import { theme } from '../../src/constants/theme';
import { BrandMark } from '../../src/components/BrandMark';
import { Header } from '../../src/components/Header';
import { BreviarioLanguageOptions, ReadingSizeOptions } from '../../src/components/PreferenceScreens';
import { ReadingText } from '../../src/components/ReadingText';
import { BRISA_VERSE, BRISA_VERSE_REFERENCE } from '../../src/content/brisaVerse';
import { typography } from '../../src/constants/typography';
import { useBrisaColors, useBrisaPreferences } from '../../src/services/brisaPreferences';
import { VOCATION_OPTIONS } from '../../src/services/examProfile';
import { READING_MODES, useBreviarioPrefs } from '../../src/breviario/ui/prefs';
import {
  applyDownloadedUpdate,
  checkAndDownloadUpdate,
  getUpdateInfo,
} from '../../src/services/appUpdates';

const APPEARANCE = [
  { value: 'dark', label: 'Escuro' },
  { value: 'paper', label: 'Claro (Papel)' },
  { value: 'system', label: 'Automático' },
] as const;
type Detail = 'language' | 'size' | 'appearance' | 'privacy' | 'about';

export default function SettingsScreen() {
  const router = useRouter();
  const { vault, unavailableMessage } = useVault();
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const { preferences, update } = useBrisaPreferences();
  const [{ mode, fontScale }] = useBreviarioPrefs();
  const [detail, setDetail] = useState<Detail | null>(null);
  const toggleDetail = (next: Detail) => setDetail(detail === next ? null : next);
  const showSaveError = () => Alert.alert('Não foi possível salvar', 'Tente novamente.');
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const updateInfo = getUpdateInfo();
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const handleCheckUpdate = async () => {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const result = await checkAndDownloadUpdate();
      if (result.status === 'unavailable') {
        Alert.alert(
          'Atualizações indisponíveis',
          'A atualização automática funciona apenas no app instalado (APK), não no Expo Go.'
        );
      } else if (result.status === 'up-to-date') {
        Alert.alert('Tudo certo', 'Você já está na versão mais recente.');
      } else if (result.status === 'downloaded') {
        Alert.alert(
          'Atualização pronta',
          'Reiniciar agora para aplicar a nova versão?',
          [
            { text: 'Depois', style: 'cancel' },
            {
              text: 'Reiniciar',
              onPress: () => {
                applyDownloadedUpdate().catch((error) =>
                  console.error('Erro ao aplicar atualização:', error)
                );
              },
            },
          ]
        );
      } else {
        Alert.alert(
          'Não foi possível verificar',
          'Confira sua conexão com a internet e tente novamente.'
        );
      }
    } finally {
      setCheckingUpdate(false);
    }
  };


  useEffect(() => {
    if (detail === null) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      setDetail(null);
      return true;
    });
    return () => listener.remove();
  }, [detail]);

  const rows = {
    lifestyle: <SettingsRow key="lifestyle" icon="user" label="Estilo de vida"
      value={VOCATION_OPTIONS.find((item) => item.value === preferences.examProfile?.vocation)?.label}
      onPress={() => router.push('/preferencias/estilo-de-vida')} />,
    calendar: <SettingsRow key="calendar" icon="calendar" label="Calendário e Rosário"
      value={(preferences.calendar === 'current' ? 'Romano atual (Brasil)' : '1962') + ' · ' + preferences.rosaryGroups + '\u00a0grupos'}
      onPress={() => router.push('/preferencias/calendario-e-rosario')} />,
    language: <SettingsRow key="language" icon="globe" label="Idioma do Breviário"
      value={READING_MODES.find((item) => item.key === mode)?.label}
      expanded={detail === 'language'} onPress={() => toggleDetail('language')} />,
    size: <SettingsRow key="size" icon="type" label="Tamanho do texto"
      value={String(Math.round(17 * fontScale))}
      expanded={detail === 'size'} onPress={() => toggleDetail('size')} />,
    appearance: <SettingsRow key="appearance" icon="sun" label="Aparência"
      value={APPEARANCE.find((item) => item.value === preferences.appearance)?.label}
      expanded={detail === 'appearance'} onPress={() => toggleDetail('appearance')} />,
    privacy: <SettingsRow key="privacy" icon="shield" label="Privacidade dos registros"
      expanded={detail === 'privacy'} onPress={() => toggleDetail('privacy')} />,
    about: <SettingsRow key="about" icon="info" label="Sobre o Brisa"
      expanded={detail === 'about'} onPress={() => toggleDetail('about')} />,
    updates: <SettingsRow key="updates" icon="download-cloud"
      label={checkingUpdate ? 'Verificando…' : 'Verificar atualizações'}
      value={updateInfo.enabled ? undefined : 'Indisponível neste canal'}
      onPress={handleCheckUpdate} />,
  };

  const panels = {
    language: <>
      <BreviarioLanguageOptions />
      <Text style={styles.infoCardText}>As traduções do Ofício incluem trechos em revisão.</Text>
    </>,
    size: <ReadingSizeOptions />,
    appearance: <View>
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
                thumbColor={preferences.reduceMotion ? colors.accent : colors.textMuted}
              />
            </View>
    </View>,
    privacy: <View style={styles.infoCard}>
      <Feather name="shield" size={16} color={colors.accent} />
      <Text style={styles.infoCardText}>
        {vault.available ? 'As anotações do exame ficam cifradas neste aparelho. Anotar não pede senha. Para ler o que foi anotado, o Brisa pede a senha ou a biometria do celular.' : unavailableMessage}
      </Text>
    </View>,
    about: <View style={styles.aboutCard}>
            <BrandMark background={colors.card} />
            <Text style={styles.aboutSub}>Versão {appVersion} · Unum Tecnologia</Text>
            <ReadingText prayer>{BRISA_VERSE}</ReadingText>
            <Text style={styles.aboutSub}>{BRISA_VERSE_REFERENCE}</Text>
            <Text style={styles.aboutText}>No monte Horeb, Elias reconhece a presença de Deus no murmúrio de uma brisa suave.</Text>
    </View>,
  };

  return (
    <SafeAreaView style={styles.container}>
      <Header title="Ajustes" onBack={() => {
        if (detail !== null) setDetail(null);
        else if (router.canGoBack()) router.back();
        else router.replace('/');
      }} />
      <View style={styles.content}>
        {detail && rows[detail]}
        <ScrollView
          key={'painel-' + (detail ?? 'menu')}
          testID="brisa-settings-body"
          style={styles.body}
          contentContainerStyle={detail ? styles.panel : styles.menu}
        >
          {detail ? panels[detail] : Object.values(rows)}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

function SettingsRow({
  icon,
  label,
  value,
  expanded,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  label: string;
  value?: string;
  expanded?: boolean;
  onPress: () => void;
}) {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={value ? label + ", " + value : label}
      aria-expanded={expanded}
      style={[styles.row, expanded !== true && styles.menuRow]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Feather name={icon} size={19} color={colors.accent} />
      <View style={styles.switchText}>
        <Text style={[styles.rowLabel, { color: colors.textPrimary }]}>{label}</Text>
        {value && <Text style={styles.rowValue}>{value}</Text>}
      </View>
      <Feather name={expanded ? 'chevron-up' : expanded === false ? 'chevron-down' : 'chevron-right'} size={19} color={colors.accent} />
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  // No menu, as linhas dividem a altura livre; em tela baixa ou letra grande, rolam.
  menu: { flexGrow: 1, gap: 6 },
  menuRow: { flexGrow: 1 },
  panel: { paddingTop: theme.spacing.sm },
  content: {
    flex: 1,
    minHeight: 0,
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    width: '100%',
    maxWidth: 650,
    alignSelf: 'center',
  },
  rowValue: { color: colors.purpleSoft, fontFamily: typography.interface, fontSize: 13, marginTop: 3 },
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
    fontFamily: typography.interface,
    fontSize: theme.fontSize.sm,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.cardBorder,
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
    fontFamily: typography.semibold,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  radioLabel: {
    fontFamily: typography.semibold,
    fontSize: theme.fontSize.md,
    color: colors.textPrimary,
    flex: 1,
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
    fontFamily: typography.interface,
    textAlign: 'center',
    fontSize: theme.fontSize.xs,
    color: colors.textMuted,
    marginTop: 2,
    marginBottom: theme.spacing.sm,
  },
  aboutText: {
    fontFamily: typography.interface,
    fontSize: theme.fontSize.sm,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },
});
