import React from 'react';
import {
  LayoutAnimation,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  UIManager,
  View,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Prayer } from '../types';
import { theme } from '../constants/theme';
import { typography } from '../constants/typography';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useBrisaColors } from '../services/brisaPreferences';
import { ReadingText } from './ReadingText';

if (Platform.OS === 'android') {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

interface PrayerCardProps {
  prayer: Prayer;
  expanded: boolean;
  onToggle: () => void;
}

function PrayerIcon({ category }: { category: string }) {
  const colors = useBrisaColors();
  if (category.includes('Nossa Senhora')) {
    return (
      <MaterialCommunityIcons
        name="hands-pray"
        size={22}
        color={colors.accent}
      />
    );
  }

  if (category.includes('Contrição') || category.includes('Confissão')) {
    return <Feather name="heart" size={21} color={colors.accent} />;
  }

  if (category.includes('Proteção')) {
    return <Feather name="shield" size={21} color={colors.accent} />;
  }

  return <Feather name="book-open" size={21} color={colors.accent} />;
}

export function PrayerCard({ prayer, expanded, onToggle }: PrayerCardProps) {
  const colors = useBrisaColors();
  const styles = makeStyles(colors);
  const { reduced } = useReducedMotion();
  const handleToggle = () => {
    if (!reduced) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    onToggle();
  };

  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.header}
        onPress={handleToggle}
        activeOpacity={0.8}
      >
        <View style={styles.iconBox}>
          <PrayerIcon category={prayer.category} />
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{prayer.title}</Text>
          <Text style={styles.category}>{prayer.category}</Text>
        </View>
        <Feather
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.textMuted}
        />
      </TouchableOpacity>

      {expanded && (
        <View style={styles.body}>
          <ReadingText prayer>{prayer.body}</ReadingText>
        </View>
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useBrisaColors>) => StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
    marginBottom: theme.spacing.sm,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  iconBox: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: 'rgba(231,200,145,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(231,200,145,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    fontSize: theme.fontSize.md,
    color: colors.textPrimary,
    fontFamily: typography.bold,
    lineHeight: 21,
  },
  category: {
    color: colors.textMuted,
    fontSize: theme.fontSize.xs,
    marginTop: 3,
  },
  body: {
    borderTopWidth: 1,
    borderTopColor: colors.cardBorder,
    backgroundColor: colors.cardElevated,
    padding: theme.spacing.md,
  },
});
