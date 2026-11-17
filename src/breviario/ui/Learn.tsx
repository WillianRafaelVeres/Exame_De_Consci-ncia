/** Breviário — cartões do modo de aprendizado (explicação da hora e de cada parte). */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../../constants/theme';
import { HOUR_GUIDES, SECTIONS, type SectionKey } from '../learn';
import type { HourIndex } from '../repository';

const LEARN_BLUE = '#8FB3D9';

export function HourIntro({ hour, onGuide }: { hour: HourIndex; onGuide: () => void }) {
  const g = HOUR_GUIDES[hour];
  return (
    <View style={styles.intro}>
      <View style={styles.titleRow}>
        <Feather name="compass" size={15} color={LEARN_BLUE} />
        <Text style={styles.kicker}>Modo de aprendizado</Text>
      </View>
      <Text style={styles.introTitle}>{g.title}</Text>
      <Text style={styles.text}>{g.summary}</Text>
      <Text style={styles.when}>{g.when}</Text>
      <View style={styles.parts}>
        {g.parts.map((p, i) => (
          <Text key={i} style={styles.part}>
            {i + 1}. {p}
          </Text>
        ))}
      </View>
      <TouchableOpacity onPress={onGuide} style={styles.guideLink} accessibilityRole="link">
        <Text style={styles.guideText}>Guia completo do Breviário</Text>
        <Feather name="chevron-right" size={15} color={LEARN_BLUE} />
      </TouchableOpacity>
    </View>
  );
}

export function SectionNote({ section }: { section: SectionKey }) {
  const s = SECTIONS[section];
  return (
    <View style={styles.note} accessibilityRole="summary">
      <View style={styles.titleRow}>
        <Feather name="info" size={14} color={LEARN_BLUE} />
        <Text style={styles.noteTitle}>{s.title}</Text>
      </View>
      <Text style={styles.text}>{s.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: {
    backgroundColor: 'rgba(143,179,217,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(143,179,217,0.3)',
    borderRadius: theme.radius.md,
    padding: 12,
    marginBottom: theme.spacing.sm,
    gap: 4,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kicker: { color: LEARN_BLUE, fontSize: theme.fontSize.xs, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' },
  introTitle: { color: theme.colors.textPrimary, fontSize: theme.fontSize.md, fontWeight: '800', marginTop: 2 },
  text: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 19 },
  when: { color: theme.colors.textMuted, fontSize: theme.fontSize.sm, fontStyle: 'italic' },
  parts: { marginTop: 4, gap: 1 },
  part: { color: theme.colors.textSecondary, fontSize: theme.fontSize.sm, lineHeight: 19 },
  guideLink: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 6, alignSelf: 'flex-start' },
  guideText: { color: LEARN_BLUE, fontWeight: '800', fontSize: theme.fontSize.sm },
  note: {
    backgroundColor: 'rgba(143,179,217,0.07)',
    borderLeftWidth: 3,
    borderLeftColor: LEARN_BLUE,
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 10,
    gap: 3,
  },
  noteTitle: { color: LEARN_BLUE, fontSize: theme.fontSize.sm, fontWeight: '800' },
});
