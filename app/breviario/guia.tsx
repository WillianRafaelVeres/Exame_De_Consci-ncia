import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useBrisaColors } from '../../src/services/brisaPreferences';
import { theme } from '../../src/constants/theme';
import { GUIDE } from '../../src/breviario/guide';
import { useOfficeColors } from '../../src/breviario/ui/colors';
import { updatePrefs } from '../../src/breviario/ui/prefs';

export default function GuiaScreen() {
  const colors = useBrisaColors();
  const officeColors = useOfficeColors();
  const styles = makeStyles(colors, officeColors);
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(GUIDE[0].id);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="Voltar"
        >
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Como rezar o Breviário</Text>
          <Text style={styles.headerSub}>Guia da estrutura do Ofício Divino</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {GUIDE.map((ch) => {
          const expanded = open === ch.id;
          return (
            <View key={ch.id} style={styles.chapter}>
              <TouchableOpacity
                style={styles.chapterHeader}
                onPress={() => setOpen(expanded ? null : ch.id)}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
              >
                <Text style={styles.chapterTitle}>{ch.title}</Text>
                <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
              </TouchableOpacity>
              {expanded && (
                <View style={styles.chapterBody}>
                  {ch.intro ? <Text style={styles.intro}>{ch.intro}</Text> : null}
                  {ch.items.map((it, i) =>
                    it.term ? (
                      <View key={i} style={styles.item}>
                        <Text style={[styles.term, /^[℣℟*†✠+]|^Ant\./.test(it.term) && styles.sign]}>{it.term}</Text>
                        <Text style={styles.itemText}>{it.text}</Text>
                      </View>
                    ) : (
                      <Text key={i} style={styles.paragraph}>
                        {it.text}
                      </Text>
                    ),
                  )}
                </View>
              )}
            </View>
          );
        })}

        <TouchableOpacity
          style={styles.cta}
          onPress={() => {
            updatePrefs({ learn: true });
            router.back();
          }}
        >
          <Feather name="compass" size={18} color={colors.background} />
          <Text style={styles.ctaText}>Ligar o modo de aprendizado nas horas</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>, officeColors: ReturnType<typeof useOfficeColors>) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.cardBorder,
  },
  backButton: { padding: theme.spacing.xs },
  headerText: { flex: 1 },
  headerTitle: { color: colors.textPrimary, fontSize: theme.fontSize.lg, fontWeight: '800' },
  headerSub: { color: colors.textMuted, fontSize: theme.fontSize.sm, marginTop: 1 },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xxl },
  chapter: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginBottom: theme.spacing.sm,
    overflow: 'hidden',
  },
  chapterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: theme.spacing.md,
  },
  chapterTitle: { color: colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800', flex: 1 },
  chapterBody: { paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.md, gap: 10 },
  intro: { color: colors.textMuted, fontSize: theme.fontSize.sm, lineHeight: 19 },
  paragraph: { color: colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 20 },
  item: { gap: 2 },
  term: { color: colors.accent, fontSize: theme.fontSize.sm, fontWeight: '800' },
  sign: { color: officeColors.rubric, fontSize: theme.fontSize.md, fontFamily: 'serif' },
  itemText: { color: colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 19 },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.accent,
    borderRadius: theme.radius.md,
    paddingVertical: 14,
    marginTop: theme.spacing.md,
  },
  ctaText: { color: colors.background, fontWeight: '800', fontSize: theme.fontSize.md },
});
