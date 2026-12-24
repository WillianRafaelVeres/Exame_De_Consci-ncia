import { useEffect, useRef, useState } from 'react';
import {
  Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button } from './Button';
import { Header } from './Header';
import { useBreviarioPrefs } from '../breviario/ui/prefs';
import { typography } from '../constants/typography';
import { rosaryMysteries, type RosaryMysteryKey } from '../content/rosary';
import { createDraft, draftChanges, editIntention, hasChanges, markSaved, reloadDraft } from '../content/rosaryIntentionsDraft';
import { mysteryLabels } from '../content/rosarySchedule';
import { useBrisaColors } from '../services/brisaPreferences';
import { ROSARY_INTENTION_LIMIT, type RosaryIntentionsStore } from '../vault/rosaryIntentions';

type Props = {
  store: RosaryIntentionsStore | null;
  focused: boolean;
  groups: readonly RosaryMysteryKey[];
  initialGroup: RosaryMysteryKey;
  /** Intenções da versão 2.0.2 que ainda estão no Cofre; trazê-las pede o desbloqueio uma única vez. */
  legacy?: { pending: boolean; bring(): Promise<boolean> };
};
type Status = 'loading' | 'ready' | 'saving' | 'saved' | 'load-failed' | 'save-failed';

const GAP = 8;
const SIDE = 16;
const MAX_WIDTH = 600;

export function RosaryIntentionsForm({ store, focused, groups, initialGroup, legacy }: Props) {
  const router = useRouter();
  const colors = useBrisaColors();
  const { width, fontScale: systemScale } = useWindowDimensions();
  const [{ fontScale }] = useBreviarioPrefs();
  const [group, setGroup] = useState(initialGroup);
  const [draft, setDraft] = useState(() => createDraft(null));
  const [status, setStatus] = useState<Status>('loading');
  const [attempt, setAttempt] = useState(0);
  const [bringing, setBringing] = useState<'idle' | 'busy' | 'failed' | 'done'>('idle');
  const [bodyHeight, setBodyHeight] = useState(0);
  const scroll = useRef<ScrollView>(null);
  const tops = useRef<number[]>([]);
  const typing = useRef<number | null>(null);

  useEffect(() => {
    if (!store) return;
    let active = true;
    setStatus('loading');
    store.load().then(
      (saved) => {
        if (!active) return;
        setDraft((current) => reloadDraft(current, saved));
        setStatus('ready');
      },
      () => { if (active) setStatus('load-failed'); },
    );
    return () => { active = false; };
  }, [store, attempt]);

  // O teclado encolhe a área de rolagem: traz de volta o campo que está sendo preenchido.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const subscription = Keyboard.addListener('keyboardDidShow', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const top = typing.current === null ? undefined : tops.current[typing.current];
        if (top !== undefined) scroll.current?.scrollTo({ y: Math.max(0, top - GAP), animated: true });
      }, 100);
    });
    return () => { clearTimeout(timer); subscription.remove(); };
  }, []);

  const unavailable = !store && focused;
  const editable = !!store && status !== 'loading' && status !== 'load-failed';
  const pending = hasChanges(draft);

  // Os nomes nunca quebram: se não couberem lado a lado, quatro grupos viram 2 × 2 e três ficam um por linha.
  const available = Math.min(width, MAX_WIDTH) - 2 * SIDE;
  const needed = 92 * fontScale * systemScale;
  const fits = (columns: number) => (available - GAP * (columns - 1)) / columns >= needed;
  const columns = fits(groups.length) ? groups.length : groups.length === 4 && fits(2) ? 2 : 1;
  const buttonWidth = (available - GAP * (columns - 1)) / columns;

  const save = async () => {
    if (!store) return;
    const changes = draftChanges(draft);
    if (!pending) {
      setStatus('saved');
      return;
    }
    setStatus('saving');
    try {
      await store.save(changes);
      setDraft((current) => markSaved(current, changes));
      setStatus('saved');
    } catch {
      setStatus('save-failed');
    }
  };

  let message = '';
  if (status === 'save-failed') message = 'Não foi possível salvar. O texto continua na tela.';
  else if (editable && status !== 'saving' && pending) message = 'Há alterações que ainda não foram salvas.';
  else if (status === 'saved') message = 'Intenções salvas';

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { backgroundColor: colors.background }]}>
      <SafeAreaView style={styles.screen}>
        <Header
          title="Intenções"
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/(tabs)/rosary-groups');
          }}
        />
        <ScrollView
          ref={scroll}
          testID="brisa-intentions-body"
          style={styles.screen}
          // A altura sem teclado é mantida, para os campos não mudarem de lugar enquanto se escreve.
          onLayout={({ nativeEvent }) => {
            const { height } = nativeEvent.layout;
            setBodyHeight((current) => Math.max(current, height));
          }}
          contentContainerStyle={[styles.content, { minHeight: bodyHeight }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.groups}>
            {groups.map((option) => {
              const selected = option === group;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityLabel={mysteryLabels[option]}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => setGroup(option)}
                  style={[styles.group, { width: buttonWidth }, selected
                    ? { backgroundColor: colors.accent, borderColor: colors.accent }
                    : { backgroundColor: colors.card, borderColor: colors.cardBorder }]}
                >
                  <Text style={[styles.groupLabel, { fontSize: 14 * fontScale, color: selected ? colors.onAccent : colors.textPrimary }]}>
                    {rosaryMysteries[option].shortTitle}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {unavailable && (
            <Text style={[styles.notice, { color: colors.textSecondary, backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              As intenções não podem ser guardadas neste aparelho.
            </Text>
          )}
          {!!store && legacy?.pending && bringing !== 'done' && (
            <View style={[styles.legacy, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
              <Text style={[styles.message, { textAlign: 'left', color: colors.textSecondary }]}>
                {bringing === 'failed'
                  ? 'Não foi possível trazer as intenções antigas. Tente de novo.'
                  : 'As intenções que você escreveu antes desta atualização estão guardadas no Cofre. Desbloqueie uma única vez para trazê-las para cá.'}
              </Text>
              <Button
                title="Trazer intenções antigas"
                variant="secondary"
                disabled={bringing === 'busy'}
                onPress={() => {
                  setBringing('busy');
                  void legacy.bring().then((brought) => {
                    setBringing(brought ? 'done' : 'failed');
                    // Recarrega sem perder o que já foi digitado nesta tela.
                    if (brought) setAttempt((value) => value + 1);
                  }, () => setBringing('failed'));
                }}
              />
            </View>
          )}
          {status === 'load-failed' && (
            <View style={styles.retry}>
              <Text accessibilityRole="alert" style={[styles.message, { color: colors.error }]}>Não foi possível abrir as intenções.</Text>
              <Button title="Tentar novamente" variant="secondary" onPress={() => setAttempt((current) => current + 1)} />
            </View>
          )}

          {rosaryMysteries[group].decades.map((decade, index) => (
            <View
              key={group + index}
              onLayout={({ nativeEvent }) => { tops.current[index] = nativeEvent.layout.y; }}
              style={styles.field}
            >
              <Text style={[styles.fieldLabel, { color: colors.textPrimary, fontSize: 15 * fontScale }]}>
                {index + 1}º mistério — {decade.title}
              </Text>
              <TextInput
                accessibilityLabel={'Intenção do ' + (index + 1) + 'º mistério, ' + decade.title}
                value={draft.values[group][index]}
                onChangeText={(text) => {
                  setDraft((current) => editIntention(current, group, index, text));
                  setStatus((current) => current === 'saving' ? current : 'ready');
                }}
                onFocus={() => { typing.current = index; }}
                onBlur={() => { if (typing.current === index) typing.current = null; }}
                placeholder="Intenção opcional"
                placeholderTextColor={colors.textMuted}
                multiline
                maxLength={ROSARY_INTENTION_LIMIT}
                autoCorrect={false}
                spellCheck={false}
                editable={editable}
                autoComplete="off"
                importantForAutofill="no"
                style={[styles.input, {
                  color: colors.textPrimary, borderColor: colors.purpleSoft, backgroundColor: colors.card, fontSize: 15 * fontScale,
                }, !editable && styles.disabled]}
              />
            </View>
          ))}
        </ScrollView>
        <View style={styles.footer}>
          <Text
            accessibilityLiveRegion="polite"
            style={[styles.message, { color: status === 'save-failed' ? colors.error : message && !pending ? colors.accent : colors.textSecondary }]}
          >
            {message}
          </Text>
          <Button title="Salvar" disabled={!editable} loading={status === 'saving'} onPress={() => { void save(); }} />
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: SIDE, paddingVertical: 12, gap: 12 },
  groups: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  group: { minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, borderWidth: 1, borderRadius: 14 },
  groupLabel: { textAlign: 'center', fontFamily: typography.semibold },
  legacy: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  notice: { borderWidth: 1, borderRadius: 14, padding: 12, fontFamily: typography.interface, fontSize: 14 },
  retry: { gap: 8 },
  field: { flexGrow: 1, gap: 6 },
  fieldLabel: { fontFamily: typography.semibold },
  input: {
    flexGrow: 1, minHeight: 50, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
    fontFamily: typography.interface, textAlignVertical: 'top',
  },
  disabled: { opacity: 0.5 },
  footer: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: SIDE, paddingTop: 6, paddingBottom: 10, gap: 6 },
  message: { minHeight: 19, textAlign: 'center', fontFamily: typography.interface, fontSize: 14 },
});
