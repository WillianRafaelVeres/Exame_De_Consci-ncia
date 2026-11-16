import React, { useEffect, useState } from 'react';
import { StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../constants/theme';
import { ExamProfile } from '../types';
import {
  EMPTY_PROFILE,
  VOCATION_OPTIONS,
  getExamProfile,
  saveExamProfile,
} from '../services/examProfile';

/** Estado de vida usado para mostrar só as perguntas que se aplicam. */
export function ExamProfileSection() {
  const [profile, setProfile] = useState<ExamProfile>(EMPTY_PROFILE);

  useEffect(() => {
    getExamProfile().then(setProfile);
  }, []);

  const update = (next: ExamProfile) => {
    setProfile(next);
    saveExamProfile(next);
  };

  return (
    <View style={styles.section}>
      <Text style={styles.sectionLabel}>Exame de consciência</Text>

      <View style={styles.infoCard}>
        <Feather name="user" size={16} color={theme.colors.accent} />
        <Text style={styles.infoCardText}>
          Informe seu estado de vida para o exame mostrar só as perguntas que se
          aplicam a você. Fica guardado apenas neste aparelho.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardLabel}>Estado de vida</Text>
        {VOCATION_OPTIONS.map((option) => {
          const active = profile.vocation === option.value;
          return (
            <TouchableOpacity
              key={option.value}
              style={styles.radioRow}
              onPress={() => update({ ...profile, vocation: option.value })}
              activeOpacity={0.7}
            >
              <View style={[styles.radioCircle, active && styles.radioCircleActive]}>
                {active && <View style={styles.radioDot} />}
              </View>
              <Text style={[styles.radioLabel, active && styles.radioLabelActive]}>
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
        {profile.vocation === null && (
          <Text style={styles.hint}>
            Enquanto nada for escolhido, o exame mostra todas as perguntas.
          </Text>
        )}
      </View>

      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.switchLabel}>Tenho filhos</Text>
          <Text style={styles.switchSub}>
            Inclui perguntas sobre a educação e a correção dos filhos.
          </Text>
        </View>
        <Switch
          value={profile.hasChildren}
          onValueChange={(value) => update({ ...profile, hasChildren: value })}
          trackColor={{ false: theme.colors.cardBorder, true: theme.colors.accentDark }}
          thumbColor={profile.hasChildren ? theme.colors.accent : theme.colors.textMuted}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: theme.spacing.xl },
  sectionLabel: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.accent,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: theme.spacing.sm,
  },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.accent + '44',
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  infoCardText: {
    flex: 1,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    lineHeight: 20,
  },
  card: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    marginBottom: theme.spacing.sm,
  },
  cardLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
    paddingHorizontal: theme.spacing.sm,
    paddingTop: theme.spacing.xs,
  },
  hint: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    fontStyle: 'italic',
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.xs,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    gap: theme.spacing.md,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: { borderColor: theme.colors.accent },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.accent,
  },
  radioLabel: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textSecondary,
    flex: 1,
  },
  radioLabelActive: {
    color: theme.colors.textPrimary,
    fontWeight: '600',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    gap: theme.spacing.md,
  },
  switchText: { flex: 1 },
  switchLabel: {
    color: theme.colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '600',
  },
  switchSub: {
    color: theme.colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
    lineHeight: 16,
  },
});
