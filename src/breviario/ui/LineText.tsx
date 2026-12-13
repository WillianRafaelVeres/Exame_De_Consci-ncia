/** Breviário — uma linha do Ofício com os estilos do livro (rubricas, capitulares, ℣/℟). */
import React, { memo } from 'react';
import { StyleSheet, Text, type TextStyle } from 'react-native';
import { HOUR_IDS, type HourIndex, type Line, type Run } from '../repository';
import { useOfficeColors } from './colors';
import { typography } from '../../constants/typography';

export const BASE_FONT = 17;

interface Props {
  line: Line;
  fontScale: number;
  /** cor do texto normal (o latim no modo bilíngue usa outra cor) */
  color?: string;
  /** tamanho relativo (o latim no modo bilíngue é um pouco menor) */
  sizeFactor?: number;
  /** toque numa menção a outra hora (ex.: "…nisi Laudes separandæ sint") */
  onHourLink?: (hour: HourIndex) => void;
}

function runStyle(style: string, base: number, colors: ReturnType<typeof useOfficeColors>): { style: TextStyle; link: HourIndex | null } {
  const s: TextStyle = {};
  let link: HourIndex | null = null;
  for (const mark of style.split('.')) {
    switch (mark) {
      case 'red':
      case 'cross':
        s.color = colors.rubric;
        break;
      case 'black':
        s.color = colors.text;
        break;
      case 'b':
        s.fontFamily = typography.readingHeading;
        break;
      case 'i':
        s.fontStyle = 'italic';
        break;
      case 'z+2':
        s.fontSize = base * 1.4;
        s.fontFamily = typography.readingHeading;
        break;
      case 'z+1':
        s.fontSize = base * 1.1;
        break;
      case 'z-1':
        s.fontSize = base * 0.82;
        break;
      case 'z1':
        s.fontSize = base * 0.74;
        break;
      default:
        if (mark.startsWith('link:')) {
          const i = HOUR_IDS.indexOf(mark.slice(5) as (typeof HOUR_IDS)[number]);
          if (i >= 0) link = i as HourIndex;
        }
    }
  }
  return { style: s, link };
}

function LineTextImpl({ line, fontScale, color, sizeFactor = 1, onHourLink }: Props) {
  const colors = useOfficeColors();
  const base = BASE_FONT * fontScale * sizeFactor;
  const heading = line.kind === 'heading';
  return (
    <Text
      style={[
        styles.line,
        { fontSize: base, lineHeight: base * 1.5, color: color ?? colors.text },
        heading && styles.heading,
        line.kind === 'title' && styles.title,
      ]}
    >
      {line.runs.map((run: Run, i: number) => {
        const { style, link } = runStyle(run[0], base, colors);
        const text = run[1].normalize('NFC');
        if (link !== null && onHourLink) {
          return (
            <Text key={i} style={[style, styles.link]} onPress={() => onHourLink(link)} accessibilityRole="link">
              {text}
            </Text>
          );
        }
        return (
          <Text key={i} style={style}>
            {text}
          </Text>
        );
      })}
    </Text>
  );
}

export const LineText = memo(LineTextImpl);

const styles = StyleSheet.create({
  line: {
    fontFamily: typography.reading,
  },
  heading: {
    marginTop: 6,
  },
  title: {
    marginTop: 2,
  },
  link: {
    textDecorationLine: 'underline',
  },
});
