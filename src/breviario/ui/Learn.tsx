import { StyleSheet, Text, View } from 'react-native';
import { theme } from '../../constants/theme';
import { typography } from '../../constants/typography';

/** Nota breve da ajuda Como rezar, ao lado da parte correspondente. */
export function SectionNote({ text }: { text: string }) {
  return (
    <View style={styles.note}>
      <Text style={styles.title}>Como rezar</Text>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    backgroundColor: 'rgba(200,181,225,0.08)',
    borderLeftWidth: 3,
    borderLeftColor: '#C8B5E1',
    marginTop: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 3,
  },
  title: { color: theme.colors.textPrimary, fontFamily: typography.semibold, fontSize: 14 },
  text: { color: theme.colors.textSecondary, fontFamily: typography.interface, fontSize: 14 },
});
