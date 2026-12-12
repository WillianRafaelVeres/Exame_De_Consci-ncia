import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Button } from './Button';
import { typography } from '../constants/typography';
import {
  getRosarySuggestionGroupForDay, getWeekdayForDate, rosaryMysteries, type RosaryMysteryKey,
} from '../content/rosary';
import { mysteryLabels } from '../content/rosarySchedule';
import { useBrisaColors } from '../services/brisaPreferences';
import type { RosaryIntentions, RosaryIntentionsStore } from '../vault/rosaryIntentionsPort';

type Props = {
  store: RosaryIntentionsStore;
  groups: readonly RosaryMysteryKey[];
  initialGroup: RosaryMysteryKey;
};

// Parte sempre dos quatro grupos: rezar com três não apaga o que foi escrito nos luminosos.
function complete(saved: RosaryIntentions | null): RosaryIntentions {
  const five = (group: RosaryMysteryKey) => Array.from({ length: 5 }, (_, index) => saved?.[group]?.[index] ?? '');
  return { joyful: five('joyful'), luminous: five('luminous'), sorrowful: five('sorrowful'), glorious: five('glorious') };
}

export function RosaryIntentionsForm({ store, groups, initialGroup }: Props) {
  const router = useRouter();
  const colors = useBrisaColors();
  const [group, setGroup] = useState(initialGroup);
  const [values, setValues] = useState<RosaryIntentions | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    store.load().then(
      (saved) => { if (active) setValues(complete(saved)); },
      () => { if (active) setError('Não foi possível abrir as intenções.'); },
    );
    return () => { active = false; };
  }, [store, attempt]);

  if (!values) {
    return (
      <View style={[styles.screen, styles.content, { backgroundColor: colors.background }]}>
        {error && (
          <>
            <Text accessibilityRole="alert" style={[styles.message, { color: colors.textPrimary }]}>{error}</Text>
            <Button title="Tentar novamente" onPress={() => setAttempt((current) => current + 1)} />
          </>
        )}
      </View>
    );
  }

  const change = (index: number, text: string) => {
    setError(null);
    setValues({ ...values, [group]: values[group].map((value, position) => (position === index ? text : value)) });
  };
  const firstEmpty = values[group].findIndex((value) => !value.trim());

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await store.save(values);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/rosary-groups');
    } catch {
      setError('Não foi possível salvar. O texto continua na tela.');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable
          accessibilityRole="button"
          aria-expanded={choosing}
          onPress={() => setChoosing((open) => !open)}
          style={[styles.selector, { backgroundColor: colors.cardSoft, borderColor: colors.purpleSoft }]}
        >
          <Text style={[styles.selectorLabel, { color: colors.textPrimary }]}>{mysteryLabels[group]}</Text>
          <Feather name={choosing ? 'chevron-up' : 'chevron-down'} size={20} color={colors.accent} />
        </Pressable>
        {choosing && groups.filter((option) => option !== group).map((option) => (
          <Pressable
            key={option}
            accessibilityRole="button"
            onPress={() => { setGroup(option); setChoosing(false); }}
            style={[styles.option, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}
          >
            <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>{mysteryLabels[option]}</Text>
          </Pressable>
        ))}

        {rosaryMysteries[group].decades.map((decade, index) => (
          <View key={decade.title} style={styles.field}>
            <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>{index + 1}ª · {decade.title}</Text>
            <TextInput
              accessibilityLabel={'Intenção do ' + (index + 1) + 'º mistério, ' + decade.title}
              value={values[group][index]}
              onChangeText={(text) => change(index, text)}
              placeholder="Intenção opcional"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={280}
              editable={!saving}
              autoComplete="off"
              importantForAutofill="no"
              style={[styles.input, { color: colors.textPrimary, borderColor: colors.purpleSoft, backgroundColor: colors.card }]}
            />
          </View>
        ))}

        <Pressable
          accessibilityRole="button"
          aria-expanded={suggesting}
          onPress={() => setSuggesting((open) => !open)}
          style={styles.link}
        >
          <Text style={[styles.optionLabel, { color: colors.accent }]}>{suggesting ? 'Ocultar sugestões' : 'Ver sugestões'}</Text>
        </Pressable>
        {suggesting && getRosarySuggestionGroupForDay(getWeekdayForDate().id).suggestions.map((suggestion) => (
          <Pressable
            key={suggestion}
            accessibilityRole="button"
            accessibilityHint="Preenche o primeiro campo vazio"
            disabled={saving || firstEmpty < 0}
            onPress={() => change(firstEmpty, suggestion)}
            style={[styles.option, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}
          >
            <Text style={[styles.message, { color: colors.textSecondary }]}>{suggestion}</Text>
          </Pressable>
        ))}

        {error && <Text accessibilityRole="alert" style={[styles.message, { color: colors.error }]}>{error}</Text>}
        <Button title="Salvar intenções" onPress={() => { void save(); }} loading={saving} arrow />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 16, gap: 12 },
  selector: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 10, paddingHorizontal: 16, borderWidth: 1, borderRadius: 14 },
  selectorLabel: { flex: 1, textAlign: 'center', fontFamily: typography.semibold, fontSize: 18 },
  option: { minHeight: 44, justifyContent: 'center', padding: 12, borderWidth: 1, borderRadius: 12 },
  optionLabel: { textAlign: 'center', fontFamily: typography.semibold, fontSize: 15 },
  field: { gap: 6 },
  fieldLabel: { fontFamily: typography.semibold, fontSize: 16 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontFamily: typography.interface, fontSize: 15 },
  link: { minHeight: 44, justifyContent: 'center' },
  message: { fontFamily: typography.interface, fontSize: 14 },
});
