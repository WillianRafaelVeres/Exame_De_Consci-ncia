import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { typography } from '../../src/constants/typography';
import { addDays, formatLongDate, localTodayISO } from '../../src/breviario/ui/format';
import { useBrisaColors } from '../../src/services/brisaPreferences';

export default function LiturgyScreen() {
  const colors = useBrisaColors();
  const [date, setDate] = useState(localTodayISO);
  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <View style={[styles.dateRow, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dia anterior" onPress={() => setDate(addDays(date, -1))} style={styles.arrow}>
          <Feather name="chevron-left" color={colors.accent} size={22} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={'Data selecionada, ' + formatLongDate(date) + '. Voltar ao dia de hoje.'} onPress={() => setDate(localTodayISO())} style={styles.date}>
          <Text style={[styles.dateLabel, { color: colors.textPrimary }]}>{formatLongDate(date)}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Próximo dia" onPress={() => setDate(addDays(date, 1))} style={styles.arrow}>
          <Feather name="chevron-right" color={colors.accent} size={22} />
        </Pressable>
      </View>
      <View style={[styles.card, { borderColor: colors.cardBorder, backgroundColor: colors.card }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>Liturgia Diária</Text>
        <Text style={[styles.message, { color: colors.textSecondary }]}>As leituras da Missa ainda não estão disponíveis nesta versão de desenvolvimento.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 16, gap: 14 },
  dateRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, borderWidth: 1 },
  arrow: { width: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  date: { flex: 1, minHeight: 48, justifyContent: 'center' },
  dateLabel: { textAlign: 'center', fontFamily: typography.semibold, fontSize: 15 },
  card: { borderRadius: 16, borderWidth: 1, padding: 17, gap: 8 },
  title: { fontFamily: typography.bold, fontSize: 21 },
  message: { fontFamily: typography.interface, fontSize: 14 },
});
