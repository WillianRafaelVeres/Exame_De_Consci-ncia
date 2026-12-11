import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../src/constants/theme';
import { useBrisaColors, useBrisaAppearance } from '../../src/services/brisaPreferences';
import { getExamProfile, isProfileSet } from '../../src/services/examProfile';

export default function ExamTabScreen() {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const paper = useBrisaAppearance() === 'paper';
  const router = useRouter();
  const [profileMissing, setProfileMissing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getExamProfile().then((profile) => setProfileMissing(!isProfileSet(profile)));
    }, [])
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Exame</Text>
        <Text style={styles.subtitle}>Recolha-se e siga o roteiro com calma.</Text>

        <LinearGradient
          colors={paper ? [colors.cardSoft, colors.card] : ['#554362', '#74607F']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.primaryCard}
        >
          <Text style={styles.primaryTitle}>Exame diário</Text>
          <Text style={styles.primaryText}>
            Os dez mandamentos, omissões, raízes e ato de contrição.
          </Text>
          <TouchableOpacity
            style={styles.primaryPill}
            onPress={() => router.push('/exam?mode=daily')}
            activeOpacity={0.82}
          >
            <Feather name="play" size={16} color={colors.onAccent} />
            <Text style={styles.primaryPillText}>Começar agora</Text>
          </TouchableOpacity>
        </LinearGradient>

        <TouchableOpacity
          style={styles.profileCard}
          onPress={() => router.push('/exam?mode=confession')}
          activeOpacity={0.76}
        >
          <Feather name="shield" size={20} color={colors.accent} />
          <View style={styles.profileText}>
            <Text style={styles.infoTitle}>Exame para a confissão</Text>
            <Text style={styles.infoSub}>
              Completo, desde a última confissão: além do exame diário, inclui os
              preceitos da Igreja e a última confissão.
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        {profileMissing && (
          <TouchableOpacity
            style={styles.profileCard}
            onPress={() => router.push('/(tabs)/settings')}
            activeOpacity={0.76}
          >
            <Feather name="user" size={20} color={colors.accent} />
            <View style={styles.profileText}>
              <Text style={styles.infoTitle}>Personalize seu exame</Text>
              <Text style={styles.infoSub}>
                Informe seu estado de vida para ver só as perguntas que se aplicam
                a você.
              </Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        )}

        <View style={styles.grid}>
          <ExamInfoCard
            icon="list"
            title="Mandamentos"
            subtitle="Estudar os 10 mandamentos"
            onPress={() => router.push('/(tabs)/guide?section=commandments')}
          />
          <ExamInfoCard
            icon="heart"
            title="Capitais"
            subtitle="Pecados e virtudes"
            onPress={() => router.push('/(tabs)/guide?section=capital-sins')}
          />
          <ExamInfoCard
            icon="briefcase"
            title="Estado de Vida"
            subtitle="Deveres concretos"
            onPress={() => router.push('/(tabs)/guide?section=state-life')}
          />
          <ExamInfoCard
            icon="book-open"
            title="Guia Espiritual"
            subtitle="Conteúdo completo"
            onPress={() => router.push('/(tabs)/guide')}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function ExamInfoCard({
  icon,
  title,
  subtitle,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  return (
    <TouchableOpacity style={styles.infoCard} onPress={onPress} activeOpacity={0.76}>
      {icon === 'heart' ? (
        <MaterialCommunityIcons
          name="heart-outline"
          size={22}
          color={colors.accent}
        />
      ) : (
        <Feather name={icon} size={22} color={colors.accent} />
      )}
      <View>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoSub}>{subtitle}</Text>
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  profileText: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  title: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.xxl,
    fontWeight: '800',
    marginTop: theme.spacing.sm,
  },
  subtitle: {
    color: colors.textMuted,
    fontSize: theme.fontSize.md,
    lineHeight: 22,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  primaryCard: {
    borderRadius: theme.radius.xl,
    padding: theme.spacing.lg,
    minHeight: 210,
    justifyContent: 'flex-end',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    marginBottom: theme.spacing.md,
  },
  primaryTitle: {
    color: colors.textPrimary,
    fontSize: 30,
    lineHeight: 32,
    fontWeight: '800',
  },
  primaryText: {
    color: 'rgba(237,225,206,0.86)',
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  primaryPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: colors.accent,
    borderRadius: 22,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },
  primaryPillText: {
    color: colors.onAccent,
    fontSize: theme.fontSize.sm,
    fontWeight: '800',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  infoCard: {
    width: '48.5%',
    minHeight: 124,
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: theme.spacing.md,
    justifyContent: 'space-between',
  },
  infoTitle: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '800',
  },
  infoSub: {
    color: colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 16,
    marginTop: 4,
  },
});
