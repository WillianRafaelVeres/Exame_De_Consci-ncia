import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { Button } from './Button';
import { typography } from '../constants/typography';
import {
  getRosarySuggestionGroupForDay, getWeekdayForDate, rosaryMysteries, type RosaryMysteryKey,
} from '../content/rosary';
import { mysteryLabels } from '../content/rosarySchedule';
import { useBrisaColors } from '../services/brisaPreferences';
import {
  emptyRosaryIntentions, ROSARY_INTENTION_LIMIT, type RosaryIntentionChanges,
  type RosaryIntentions, type RosaryIntentionsStore,
} from '../vault/rosaryIntentions';

type Props = {
  store: RosaryIntentionsStore;
  groups: readonly RosaryMysteryKey[];
  initialGroup: RosaryMysteryKey;
};

export function RosaryIntentionsForm({ store, groups, initialGroup }: Props) {
  const router = useRouter();
  const colors = useBrisaColors();
  const [group, setGroup] = useState(initialGroup);
  const [values, setValues] = useState<RosaryIntentions | null>(null);
  const [changes, setChanges] = useState<RosaryIntentionChanges>({});
  const [choosing, setChoosing] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [field, setField] = useState(0);
  const [suggestionIndex, setSuggestionIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setError(null);
    store.load().then(
      (saved) => { if (active) setValues(saved ?? emptyRosaryIntentions()); },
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
    setChanges((previous) => ({
      ...previous,
      [group]: (previous[group] ?? values[group]).map((value, position) => position === index ? text : value),
    }));
  };
  const currentGroup = changes[group] ?? values[group];
  const decade = rosaryMysteries[group].decades[field];
  const suggestions = getRosarySuggestionGroupForDay(getWeekdayForDate().id).suggestions;

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await store.save(changes);
      if (router.canGoBack()) router.back();
      else router.replace('/(tabs)/rosary-groups');
    } catch {
      setError('Não foi possível salvar. O texto continua na tela.');
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView style={styles.body} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
            onPress={() => { setGroup(option); setField(0); setSuggesting(false); setChoosing(false); }}
            style={[styles.option, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}
          >
            <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>{mysteryLabels[option]}</Text>
          </Pressable>
        ))}

        {!choosing && <>
          <View style={styles.field}>
            <Text style={[styles.fieldLabel, { color: colors.textPrimary }]}>{field + 1}ª · {decade.title}</Text>
            <TextInput
              accessibilityLabel={'Intenção do ' + (field + 1) + 'º mistério, ' + decade.title}
              value={currentGroup[field]}
              onChangeText={(text) => change(field, text)}
              placeholder="Intenção opcional"
              placeholderTextColor={colors.textMuted}
              multiline
              maxLength={ROSARY_INTENTION_LIMIT}
              autoCorrect={false}
              spellCheck={false}
              editable={!saving}
              autoComplete="off"
              importantForAutofill="no"
              style={[styles.input, { color: colors.textPrimary, borderColor: colors.purpleSoft, backgroundColor: colors.card }]}
            />
          </View>
          <View style={styles.pager}>
            <Button title="Anterior" variant="secondary" disabled={field === 0 || saving}
              onPress={() => { setField((i) => i - 1); setSuggesting(false); }} />
            <Button title="Próximo mistério" variant="secondary" disabled={field === 4 || saving}
              onPress={() => { setField((i) => i + 1); setSuggesting(false); }} />
          </View>
          <Pressable accessibilityRole="button" aria-expanded={suggesting}
            disabled={saving || !!currentGroup[field].trim()}
            onPress={() => { setSuggestionIndex(0); setSuggesting((open) => !open); }} style={styles.link}>
            <Text style={[styles.optionLabel, { color: colors.accent }]}>{suggesting ? 'Ocultar sugestões' : 'Ver sugestões'}</Text>
          </Pressable>
          {suggesting && suggestions.length > 0 && !currentGroup[field].trim() && (
            <View style={styles.field}>
              <Button title={suggestions[suggestionIndex]} variant="secondary"
                onPress={() => { change(field, suggestions[suggestionIndex]); setSuggesting(false); }} />
              <Button title="Outra sugestão" variant="secondary"
                onPress={() => setSuggestionIndex((i) => (i + 1) % suggestions.length)} />
            </View>
          )}
        </>}

        {error && <Text accessibilityRole="alert" style={[styles.message, { color: colors.error }]}>{error}</Text>}
      </ScrollView>
      <View style={styles.footer}>
        <Button title="Salvar intenções" disabled={choosing} onPress={() => { void save(); }} loading={saving} arrow />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flexGrow: 0, flexShrink: 1 },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: 16, gap: 12 },
  selector: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 10, paddingHorizontal: 16, borderWidth: 1, borderRadius: 14 },
  selectorLabel: { flex: 1, textAlign: 'center', fontFamily: typography.semibold, fontSize: 18 },
  option: { minHeight: 44, justifyContent: 'center', padding: 12, borderWidth: 1, borderRadius: 12 },
  optionLabel: { textAlign: 'center', fontFamily: typography.semibold, fontSize: 15 },
  field: { gap: 6 },
  pager: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  footer: { paddingHorizontal: 16, paddingVertical: 8 },
  fieldLabel: { fontFamily: typography.semibold, fontSize: 16 },
  input: { minHeight: 50, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontFamily: typography.interface, fontSize: 15 },
  link: { minHeight: 44, justifyContent: 'center' },
  message: { fontFamily: typography.interface, fontSize: 14 },
});
