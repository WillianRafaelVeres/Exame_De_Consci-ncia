import React, { useEffect, useRef, useState } from 'react';
import { Button } from './Button';
import { useVault } from '../context/VaultAuthContext';
import { VOCATION_OPTIONS } from '../services/examProfile';
import type { ExamProfile } from '../types';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { READING_MODES, useBreviarioPrefs } from '../breviario/ui/prefs';
import { theme } from '../constants/theme';
import { typography } from '../constants/typography';
import { useBrisaColors, useBrisaPreferences } from '../services/brisaPreferences';


type Notice = { message: string; retry: () => void };
type Save = (action: () => Promise<void>) => void;

function useSave(): [boolean, Notice | null, Save] {
  const saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  function run(action: () => Promise<void>) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setNotice(null);
    void action()
      .catch(() => {
        setNotice({ message: 'Não foi possível salvar. Tente novamente.', retry: () => run(action) });
      })
      .finally(() => {
        saving.current = false;
        setBusy(false);
      });
  }

  return [busy, notice, run];
}

function ChoiceGroup<Value extends string | number>({
  label,
  options,
  value,
  onSelect,
  disabled,
}: {
  label: string;
  options: readonly { value: Value; label: string; detail?: string }[];
  value: Value;
  onSelect: (value: Value) => void;
  disabled?: boolean;
}) {
  const colors = useBrisaColors();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.groupLabel, { color: colors.accent }]}>{label}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.group, {
        backgroundColor: colors.card,
        borderColor: colors.cardBorder,
      }]}>
        {options.map((option, index) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityHint={option.detail}
              aria-checked={selected}
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              onPress={() => onSelect(option.value)}
              style={({ pressed }) => [styles.choice, {
                opacity: pressed ? 0.7 : 1,
                borderTopWidth: index ? StyleSheet.hairlineWidth : 0,
                borderColor: colors.cardBorder,
              }]}
            >
              <View style={styles.choiceCopy}>
                <Text style={[styles.choiceLabel, { color: colors.textPrimary }]}>{option.label}</Text>
                {option.detail && (
                  <Text style={[styles.detail, { color: colors.textSecondary }]}>{option.detail}</Text>
                )}
              </View>
              <Feather
                name={selected ? 'check-circle' : 'circle'}
                size={20}
                color={selected ? colors.accent : colors.textMuted}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function LifestylePreview() {
  const colors = useBrisaColors();
  const { vault, status, generation } = useVault();
  if (!vault.available) return (
    <Text style={[styles.intro, { color: colors.textSecondary }]}>
      As preferências de estilo de vida estarão disponíveis com o Cofre privado.
    </Text>
  );
  return generation
    ? <ProtectedLifestyle key={generation} />
    : <Button title="Abrir Cofre para personalizar" variant="secondary"
        disabled={status === 'authenticating' || status === 'suspended'}
        onPress={() => void vault.unlock().catch(() => undefined)} />;
}

function ProtectedLifestyle() {
  const colors = useBrisaColors();
  const { vault, generation } = useVault();
  const [profile, setProfile] = useState<ExamProfile | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, notice, save] = useSave();

  useEffect(() => {
    let current = true;
    void vault.readExamJournal().then((journal) => {
      if (current && vault.getAccessGeneration() === generation) setProfile(journal.profile);
    }).catch(() => undefined);
    return () => { current = false; };
  }, [generation, vault]);

  if (!profile) return null;
  return (
    <>
      <Text style={[styles.intro, { color: colors.textSecondary }]}>
        Suas respostas ajudam a escolher as perguntas do exame que mais se encaixam na sua vida.
      </Text>
      <ChoiceGroup
        label="Qual é o seu estado de vida?"
        options={[...VOCATION_OPTIONS, { value: 'none', label: 'Prefiro não responder' }] as const}
        value={profile.vocation ?? 'none'}
        disabled={busy}
        onSelect={(vocation) => { setSaved(false); setProfile({ ...profile, vocation: vocation === 'none' ? null : vocation }); }}
      />
      <ChoiceGroup label="Você tem filhos?"
        options={[{ value: 'yes', label: 'Sim' }, { value: 'no', label: 'Não' }] as const}
        value={profile.hasChildren ? 'yes' : 'no'} disabled={busy}
        onSelect={(value) => { setSaved(false); setProfile({ ...profile, hasChildren: value === 'yes' }); }}
      />
      <Button title="Salvar estilo de vida" disabled={busy} onPress={() => save(async () => {
        await vault.saveExamProfile(profile);
        if (vault.getAccessGeneration() === generation) setSaved(true);
      })} />
      {(notice || saved) && <Text aria-live="polite" style={[styles.intro, { color: colors.textSecondary }]}>
        {notice?.message ?? 'Estilo de vida salvo no Cofre.'}
      </Text>}
    </>
  );
}

function CalendarRosaryOptions({ save, disabled }: { save: Save; disabled: boolean }) {
  const { preferences, update } = useBrisaPreferences();

  return (
    <>
      <ChoiceGroup
        label="Qual calendário você prefere?"
        value={preferences.calendar}
        options={[
          { value: 'current', label: 'Romano atual (Brasil)' },
          { value: '1962', label: '1962' },
        ]}
        disabled={disabled}
        onSelect={(calendar) => save(() => update({ calendar }))}
      />
      <ChoiceGroup
        label="Com quantos grupos de mistérios você quer rezar o Rosário?"
        value={preferences.rosaryGroups}
        options={[
          { value: 3, label: '3 grupos', detail: 'Gozosos, dolorosos e gloriosos' },
          { value: 4, label: '4 grupos', detail: 'Inclui os mistérios luminosos' },
        ]}
        disabled={disabled}
        onSelect={(rosaryGroups) => save(() => update({ rosaryGroups }))}
      />
    </>
  );
}

export function BreviarioLanguageOptions() {
  const [prefs, setPrefs] = useBreviarioPrefs();

  return (
    <ChoiceGroup
      label="Idioma do Breviário"
      value={prefs.mode}
      options={READING_MODES.map(({ key, label }) => ({ value: key, label }))}
      onSelect={(mode) => setPrefs({ mode })}
    />
  );
}

const readingSizeOptions = [
  { value: 15, label: 'Pequeno' },
  { value: 17, label: 'Padrão' },
  { value: 19, label: 'Grande' },
  { value: 22, label: 'Extra' },
] as const;

export function ReadingSizeOptions() {
  const colors = useBrisaColors();
  const [prefs, setPrefs] = useBreviarioPrefs();
  const size = 17 * prefs.fontScale;
  const nearest = readingSizeOptions.reduce((best, option) =>
    Math.abs(option.value - size) < Math.abs(best.value - size) ? option : best);

  return (
    <>
      <ChoiceGroup
        label="Tamanho do texto"
        value={nearest.value}
        options={readingSizeOptions}
        onSelect={(value) => setPrefs({ fontScale: value / 17 })}
      />
      <View style={[styles.preview, { backgroundColor: colors.cardSoft, borderColor: colors.cardBorder }]}>
        <Text style={[styles.groupLabel, { color: colors.accent }]}>Prévia</Text>
        <Text style={{
          color: colors.textPrimary,
          fontFamily: typography.reading,
          fontSize: size,
          lineHeight: Math.ceil(size * 1.55),
        }}>
          Em silêncio e oração, entrego este momento a Deus.
        </Text>
      </View>
    </>
  );
}

function Retry({ message, retry }: Notice) {
  const colors = useBrisaColors();
  return (
    <Pressable onPress={retry} accessibilityRole="button" style={styles.retry}>
      <Text accessibilityLiveRegion="polite" style={[styles.detail, { color: colors.error }]}>{message}</Text>
      <Text style={[styles.choiceLabel, { color: colors.accent }]}>Tentar novamente</Text>
    </Pressable>
  );
}

function PreferencesPage({
  title,
  subtitle,
  back,
  notice,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  back?: () => void;
  notice: Notice | null;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const colors = useBrisaColors();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.column}>
          {back && (
            <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Voltar" style={styles.back}>
              <Feather name="chevron-left" size={21} color={colors.accent} />
              <Text style={[styles.detail, { color: colors.accent }]}>Voltar</Text>
            </Pressable>
          )}
          {subtitle && <Text style={[styles.groupLabel, { color: colors.accent }]}>{subtitle}</Text>}
          <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
          {children}
          {notice && <Retry {...notice} />}
        </View>
      </ScrollView>
      {footer && <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  );
}

export function LifestylePreferencesScreen() {
  const router = useRouter();
  return (
    <PreferencesPage
      title="Estilo de vida"
      back={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/settings');
      }}
      notice={null}
    >
      <LifestylePreview />
    </PreferencesPage>
  );
}

export function CalendarRosaryPreferencesScreen() {
  const router = useRouter();
  const [busy, notice, save] = useSave();
  return (
    <PreferencesPage
      title="Calendário e Rosário"
      back={() => {
        if (busy) return;
        if (router.canGoBack()) router.back();
        else router.replace('/(tabs)/settings');
      }}
      notice={notice}
    >
      <CalendarRosaryOptions save={save} disabled={busy} />
    </PreferencesPage>
  );
}

const setupTitles = ['Estilo de vida', 'Calendário e Rosário', 'Leitura'];

export function FirstRunPreferencesScreen() {
  const router = useRouter();
  const colors = useBrisaColors();
  const { update } = useBrisaPreferences();
  const [step, setStep] = useState(0);
  const [busy, notice, save] = useSave();
  const last = step === setupTitles.length - 1;

  function finish() {
    save(async () => {
      await update({ onboardingComplete: true });
      router.replace('/');
    });
  }

  return (
    <PreferencesPage
      key={step}
      title={setupTitles[step]}
      subtitle={`Configuração inicial · ${step + 1} de ${setupTitles.length}`}
      back={step > 0 ? () => { if (!busy) setStep(step - 1); } : undefined}
      notice={notice}
      footer={(
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={last ? finish : () => setStep(step + 1)}
            style={[styles.action, { backgroundColor: colors.accent, opacity: busy ? 0.6 : 1 }]}
          >
            <Text style={[styles.actionLabel, { color: colors.onAccent }]}>{last ? 'Começar' : 'Continuar'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={finish} style={styles.action}>
            <Text style={[styles.actionLabel, { color: colors.accent }]}>Pular para o Início</Text>
          </Pressable>
        </View>
      )}
    >
      {step === 0 && <LifestylePreview />}
      {step === 1 && <CalendarRosaryOptions save={save} disabled={busy} />}
      {last && <>
        <BreviarioLanguageOptions />
        <ReadingSizeOptions />
      </>}
    </PreferencesPage>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flexGrow: 1, padding: theme.spacing.md, paddingBottom: theme.spacing.xl },
  column: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  footer: { width: '100%', maxWidth: 652, padding: theme.spacing.md, alignSelf: 'center' },
  back: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  title: { fontFamily: typography.bold, fontSize: 30, lineHeight: 38, marginBottom: theme.spacing.lg },
  intro: { fontFamily: typography.interface, fontSize: 15, lineHeight: 23, marginBottom: theme.spacing.lg },
  section: { marginBottom: theme.spacing.lg },
  groupLabel: { fontFamily: typography.bold, fontSize: 14, lineHeight: 19, marginBottom: theme.spacing.sm },
  group: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  choice: { minHeight: 54, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  choiceCopy: { flex: 1 },
  choiceLabel: { fontFamily: typography.semibold, fontSize: 16 },
  detail: { fontFamily: typography.interface, fontSize: 14, lineHeight: 20 },
  preview: { padding: theme.spacing.md, borderWidth: 1, borderRadius: 16, marginBottom: theme.spacing.lg },
  retry: { paddingBottom: theme.spacing.md, minHeight: 52, justifyContent: 'center' },
  actions: { gap: theme.spacing.sm },
  action: { minHeight: 50, padding: 12, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontFamily: typography.bold, fontSize: 16, textAlign: 'center' },
});
