/** Breviário — escolha do idioma do Ofício (só português, os dois ou só latim). */
import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../constants/theme';
import { useBrisaColors } from '../../services/brisaPreferences';
import { READING_MODES, useBreviarioPrefs } from './prefs';

export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const [prefs, setPrefs] = useBreviarioPrefs();
  const colors = useBrisaColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View>
      <View style={[styles.segment, compact && styles.segmentCompact]} accessibilityRole="radiogroup" accessibilityLabel="Idioma do Ofício">
        {READING_MODES.map((m) => {
          const active = prefs.mode === m.key;
          return (
            <TouchableOpacity
              key={m.key}
              style={[styles.item, compact && styles.itemCompact, active && styles.itemActive]}
              onPress={() => setPrefs({ mode: m.key })}
              accessibilityRole="radio"
              accessibilityLabel={m.a11y}
              accessibilityState={{ checked: active }}
              aria-checked={active}
            >
              <Text
                style={[styles.text, active && styles.textActive]}
              >
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  segment: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 3,
  },
  item: { flexGrow: 1, minWidth: 72, minHeight: 42, justifyContent: 'center', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 9 },
  segmentCompact: { padding: 1 },
  itemCompact: { minWidth: 48 },
  itemActive: { backgroundColor: colors.accent },
  text: { color: colors.textSecondary, textAlign: 'center', fontWeight: '700', fontSize: theme.fontSize.sm },
  textActive: { color: colors.onAccent },
});
