/** Breviário — escolha do idioma do Ofício (só português, os dois ou só latim). */
import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { typography } from '../../constants/typography';
import { useBrisaColors, useBrisaTokens } from '../../services/brisaPreferences';
import { READING_MODES, useBreviarioPrefs } from './prefs';

export function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const [prefs, setPrefs] = useBreviarioPrefs();
  const colors = useBrisaColors();
  const tokens = useBrisaTokens();
  const styles = useMemo(() => makeStyles(colors, tokens), [colors, tokens]);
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
              <Text style={[styles.text, active && styles.textActive]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const makeStyles = (
  colors: ReturnType<typeof useBrisaColors>,
  tokens: ReturnType<typeof useBrisaTokens>,
) => StyleSheet.create({
  segment: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: 4,
    gap: 4,
  },
  item: {
    flexGrow: 1,
    minWidth: 72,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
  },
  segmentCompact: { padding: 3 },
  itemCompact: { minWidth: 48, minHeight: 38 },
  itemActive: {
    backgroundColor: colors.purple,
    borderWidth: 1,
    borderColor: tokens.heroBorder,
  },
  text: { color: colors.textSecondary, textAlign: 'center', fontFamily: typography.semibold, fontSize: 13 },
  textActive: { color: tokens.heroTitle },
});
