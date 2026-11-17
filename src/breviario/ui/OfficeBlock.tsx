/** Breviário — um bloco do Ofício (Início, Salmos, Leitura, Oração…) no modo de leitura escolhido. */
import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { displayPtLine, isPairable, plainText, type Block, type HourIndex, type Line } from '../repository';
import { breviarioColors } from './colors';
import { LineText } from './LineText';
import type { BreviarioPrefs } from './prefs';

interface Props {
  block: Block;
  prefs: BreviarioPrefs;
  onHourLink?: (hour: HourIndex) => void;
}

function isEmpty(line: Line): boolean {
  return plainText(line).trim() === '';
}

function OfficeBlockImpl({ block, prefs, onHourLink }: Props) {
  const { mode, fontScale, markDrafts } = prefs;
  const rows: React.ReactNode[] = [];

  const ptRow = (i: number, key: string) => {
    const d = displayPtLine(block, i);
    if (isEmpty(d.line)) return null;
    const draft = markDrafts && d.status === 'r';
    return (
      <View key={key} style={[styles.row, draft && styles.draft]}>
        <LineText line={d.line} fontScale={fontScale} onHourLink={onHourLink} />
      </View>
    );
  };
  const laRow = (line: Line, key: string, secondary: boolean) =>
    isEmpty(line) ? null : (
      <View key={key} style={styles.row}>
        <LineText
          line={line}
          fontScale={fontScale}
          color={secondary ? breviarioColors.latin : undefined}
          sizeFactor={secondary ? 0.9 : 1}
          onHourLink={onHourLink}
        />
      </View>
    );

  if (mode === 'la') {
    block.la.forEach((l, i) => rows.push(laRow(l, `la${i}`, false)));
  } else if (mode === 'pt') {
    block.pt.forEach((_, i) => rows.push(ptRow(i, `pt${i}`)));
  } else if (isPairable(block)) {
    // bilíngue, linha a linha: o latim (texto oficial) e logo abaixo o português
    block.pt.forEach((_, i) => {
      const la = block.la[i];
      const d = displayPtLine(block, i);
      if (d.fromLatin || plainText(la) === plainText(d.line)) {
        rows.push(ptRow(i, `p${i}`));
      } else {
        rows.push(
          <View key={`g${i}`} style={styles.pair}>
            {laRow(la, `l${i}`, true)}
            {ptRow(i, `p${i}`)}
          </View>,
        );
      }
    });
  } else {
    // as colunas não se correspondem linha a linha (ex.: hinos divididos de outro jeito)
    block.la.forEach((l, i) => rows.push(laRow(l, `la${i}`, true)));
    rows.push(<View key="sep" style={styles.separator} />);
    block.pt.forEach((_, i) => rows.push(ptRow(i, `pt${i}`)));
  }

  return <View style={styles.block}>{rows}</View>;
}

export const OfficeBlock = memo(OfficeBlockImpl);

const styles = StyleSheet.create({
  block: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(130,118,106,0.35)',
  },
  row: {
    paddingVertical: 1,
    paddingLeft: 10,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  draft: {
    borderLeftColor: breviarioColors.draftMark,
    backgroundColor: breviarioColors.draftBg,
  },
  pair: {
    marginBottom: 6,
  },
  separator: {
    height: 8,
  },
});
