import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../../src/constants/theme';
import { useBrisaColors, useBrisaAppearance } from '../../src/services/brisaPreferences';

export default function ExamTabScreen() {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const paper = useBrisaAppearance() === 'paper';
  const router = useRouter();
  const { width, fontScale } = useWindowDimensions();
  const stackedCards = width / fontScale < 420;
  return (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.container}>
      <ScrollView style={styles.body} showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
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
          accessibilityRole="button"
          accessibilityLabel="Exame para a confissão"
          onPress={() => router.push('/exam?mode=confession&origem=aba-exame')}
          activeOpacity={0.76}
        >
          <Feather name="shield" size={20} color={colors.accent} />
          <View style={styles.profileText}>
            <Text style={styles.infoTitle}>Exame para a confissão</Text>
            <Text style={styles.infoSub}>
              Preceitos, mandamentos e pecados capitais.
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <View style={styles.grid}>
          <ExamInfoCard
            stacked={stackedCards}
            icon="list"
            title="Mandamentos"
            subtitle="Estudar os 10 mandamentos"
            onPress={() => router.push('/(tabs)/guide?section=commandments')}
          />
          <ExamInfoCard
            stacked={stackedCards}
            icon="heart"
            title="Capitais"
            subtitle="Pecados e virtudes"
            onPress={() => router.push('/(tabs)/guide?section=capital-sins')}
          />
          <ExamInfoCard
            stacked={stackedCards}
            icon="briefcase"
            title="Estado de Vida"
            subtitle="Deveres concretos"
            onPress={() => router.push('/(tabs)/guide?section=state-life')}
          />
          <ExamInfoCard
            stacked={stackedCards}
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
  stacked,
  title,
  subtitle,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  stacked: boolean;
  title: string;
  subtitle: string;
  onPress: () => void;
}) {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  return (
    <TouchableOpacity style={[styles.infoCard, stacked && styles.stackedCard]} onPress={onPress} activeOpacity={0.76}>
      {icon === 'heart' ? (
        <MaterialCommunityIcons
          name="heart-outline"
          size={22}
          color={colors.accent}
        />
      ) : (
        <Feather name={icon} size={22} color={colors.accent} />
      )}
      <View style={styles.cardCopy}>
        <Text style={styles.infoTitle}>{title}</Text>
        <Text style={styles.infoSub}>{subtitle}</Text>
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  body: { flex: 1 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: colors.card,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: colors.accent + '44',
    padding: theme.spacing.md,

  },
  profileText: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    width: '100%', maxWidth: 650, alignSelf: 'center',
    paddingHorizontal: 16, paddingVertical: 8, gap: 7,
  },
  primaryCard: {
    borderRadius: theme.radius.xl,
    padding: theme.spacing.md,
        borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',

  },
  primaryTitle: {
    color: colors.textPrimary,
    fontSize: 24,
    lineHeight: 29,
    fontWeight: '800',
  },
  primaryText: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.xs,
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
    minHeight: 70,
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    padding: theme.spacing.md,
    justifyContent: 'space-between',
  },
  stackedCard: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 10, minHeight: 47, paddingVertical: 5 },
  cardCopy: { flexShrink: 1, minWidth: 0 },
  infoTitle: {
    color: colors.textPrimary,
    fontSize: theme.fontSize.md,
    fontWeight: '800',
  },
  infoSub: {
    color: colors.textMuted,
    fontSize: theme.fontSize.xs,
    lineHeight: 16,
    marginTop: 1,
  },
});
