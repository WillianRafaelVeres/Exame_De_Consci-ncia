import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { typography } from '../constants/typography';
import { versionNotes, type LibraryPrayer } from '../content/prayerLibrary';
import { useBrisaColors } from '../services/brisaPreferences';
import { ReadingText } from './ReadingText';

type Props = { prayer: LibraryPrayer; expanded: boolean; onToggle: () => void };

export function PrayerCard({ prayer, expanded, onToggle }: Props) {
  const colors = useBrisaColors();
  const [variantIndex, setVariantIndex] = useState(0);
  const selected = prayer.variants[variantIndex];
  const notes = versionNotes(selected);
  const canRead = prayer.variants.some((variant) => variant.reading);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.cardBorder }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={canRead ? prayer.title : prayer.title + ". Texto em revisão"}
        aria-expanded={expanded}
        onPress={onToggle}
        style={({ pressed }) => [styles.header, pressed && { backgroundColor: colors.cardSoft }]}
      >
        <View style={styles.titleBlock}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{prayer.title}</Text>
          {!canRead && <Text style={[styles.note, { color: colors.textSecondary }]}>Texto em revisão</Text>}
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.accent} />
      </Pressable>
      {expanded && (
        <View style={[styles.body, { borderTopColor: colors.cardBorder }]}>
          {prayer.variants.length > 1 ? (
            <View role="group" accessibilityLabel={'Versões de ' + prayer.title} style={styles.variants}>
              {prayer.variants.map((variant, index) => {
                const active = variantIndex === index;
                const selection = Platform.OS === 'web'
                  ? { 'aria-pressed': active }
                  : { accessibilityState: { selected: active } };
                return (
                  <Pressable
                    key={variant.id}
                    accessibilityRole="button"
                    {...selection}
                    onPress={() => setVariantIndex(index)}
                    style={[
                      styles.option,
                      {
                        borderColor: active ? colors.accent : colors.cardBorder,
                        backgroundColor: active ? colors.cardSoft : colors.card,
                      },
                    ]}
                  >
                    <Text style={[styles.optionLabel, { color: colors.textPrimary }]}>{variant.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          ) : selected.label !== 'Português' && (
            <Text style={[styles.note, { color: colors.textSecondary }]}>{selected.label}</Text>
          )}
          {selected.reading ? (
            <>
              {selected.reading.paragraphs.map((paragraph, index) => (
                <ReadingText key={index} prayer>{paragraph}</ReadingText>
              ))}
              <Text style={[styles.note, { color: colors.textSecondary }]}>{notes.status}</Text>
            </>
          ) : (
            <Text aria-live="polite" style={[styles.note, { color: colors.textSecondary }]}>{notes.status}</Text>
          )}
          <Text style={[styles.note, { color: colors.textSecondary }]}>{notes.detail}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  header: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 10, padding: 14 },
  titleBlock: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontFamily: typography.semibold, fontSize: 17 },
  note: { fontFamily: typography.interface, fontSize: 13 },
  body: { borderTopWidth: 1, padding: 14, gap: 10 },
  variants: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 44, maxWidth: '100%', borderRadius: 12, borderWidth: 1, justifyContent: 'center', padding: 8 },
  optionLabel: { fontFamily: typography.semibold, fontSize: 14 },
});
