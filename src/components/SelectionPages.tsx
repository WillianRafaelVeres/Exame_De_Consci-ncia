import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button } from './Button';
import { useBrisaColors } from '../services/brisaPreferences';

export function SelectionPages({ items, rowHeight = 54 }: { items: readonly ReactNode[]; rowHeight?: number }) {
  const { height, fontScale } = useWindowDimensions();
  const colors = useBrisaColors();
  const [space, setSpace] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const available = space ?? Math.max(120, height - 120);
  const row = Math.ceil(rowHeight * Math.max(1, fontScale));
  const perPage = available >= items.length * (row + 5)
    ? Math.max(items.length, 1)
    : Math.max(1, Math.floor((available - 56) / (row + 5)));
  const pageCount = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(page, pageCount - 1);

  return (
    <View style={styles.list} onLayout={({ nativeEvent }) => setSpace(nativeEvent.layout.height)}>
      <View style={styles.rows}>
        {items.slice(current * perPage, (current + 1) * perPage)}
      </View>
      {pageCount > 1 && (
        <View style={styles.navigation}>
          <View style={styles.action}><Button title="Anterior" variant="secondary" disabled={!current} onPress={() => setPage(current - 1)} /></View>
          <Text style={{ color: colors.textSecondary }} accessibilityLabel={'Página ' + (current + 1) + ' de ' + pageCount}>
            {current + 1}/{pageCount}
          </Text>
          <View style={styles.action}><Button title="Próxima página" variant="secondary" disabled={current + 1 === pageCount} onPress={() => setPage(current + 1)} /></View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1, minHeight: 0, justifyContent: 'space-between' },
  rows: { gap: 5 },
  navigation: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  action: { flex: 1 },
});
