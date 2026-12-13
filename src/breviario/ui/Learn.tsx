import { StyleSheet, Text, View } from 'react-native';
import { useBrisaColors } from '../../services/brisaPreferences';
import { useOfficeColors } from './colors';
import { typography } from '../../constants/typography';

/** Nota breve da ajuda Como rezar, ao lado da parte correspondente. */
export function SectionNote({ text }: { text: string }) {
  const colors = useBrisaColors();
  const officeColors = useOfficeColors();
  return (
    <View style={[styles.note, { borderLeftColor: officeColors.latin, backgroundColor: colors.cardSoft }]}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>Como rezar</Text>
      <Text style={[styles.text, { color: colors.textSecondary }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    borderLeftWidth: 3,
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 3,
  },
  title: { fontFamily: typography.semibold, fontSize: 14 },
  text: { fontFamily: typography.interface, fontSize: 14 },
});
