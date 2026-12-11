/** Breviário — escolha do idioma do Ofício (só português, os dois ou só latim). */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '../../constants/theme';
import { READING_MODES, useBreviarioPrefs } from './prefs';

export function LanguagePicker({ showLabel = false }: { showLabel?: boolean }) {
  const [prefs, setPrefs] = useBreviarioPrefs();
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
              accessibilityState={{ selected: active }}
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

const styles = StyleSheet.create({
  label: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    marginBottom: 6,
    marginLeft: 2,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    padding: 3,
  },
  item: { flex: 1, alignItems: 'center', paddingVertical: 8, paddingHorizontal: 4, borderRadius: 9 },
  itemActive: { backgroundColor: theme.colors.accent },
  text: { color: theme.colors.textSecondary, fontWeight: '700', fontSize: theme.fontSize.sm },
  textActive: { color: theme.colors.background },
});
