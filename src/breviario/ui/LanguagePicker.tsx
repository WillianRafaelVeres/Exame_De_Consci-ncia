/** Breviário — escolha do idioma do Ofício (só português, os dois ou só latim). */
import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../constants/theme';
import { useBrisaColors } from '../../services/brisaPreferences';
import { READING_MODES, useBreviarioPrefs } from './prefs';

export function LanguagePicker({ showLabel = false }: { showLabel?: boolean }) {
  const [prefs, setPrefs] = useBreviarioPrefs();
  const colors = useBrisaColors();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  return (
    <View>
      {showLabel && <Text style={styles.label}>Idioma do Ofício</Text>}
      <View style={styles.segment} accessibilityRole="radiogroup">
        {READING_MODES.map((m) => {
          const active = prefs.mode === m.key;
          return (
            <TouchableOpacity
              key={m.key}
              style={[styles.item, active && styles.itemActive]}
              onPress={() => setPrefs({ mode: m.key })}
              accessibilityRole="radio"
              accessibilityLabel={m.a11y}
              accessibilityState={{ checked: active }}
              aria-checked={active}
            >
              <Text
                style={[styles.text, active && styles.textActive]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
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
  label: {
    color: colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    marginBottom: 6,
    marginLeft: 2,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 3,
  },
  item: { flex: 1, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 9 },
  itemActive: { backgroundColor: colors.accent },
  text: { color: colors.textSecondary, fontWeight: '700', fontSize: theme.fontSize.sm },
  textActive: { color: colors.onAccent },
});
