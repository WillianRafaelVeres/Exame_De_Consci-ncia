import { Text, type TextProps } from 'react-native';
import { useBreviarioPrefs } from '../breviario/ui/prefs';
import { typography } from '../constants/typography';
import { useBrisaColors } from '../services/brisaPreferences';

type ReadingTextProps = TextProps & { prayer?: boolean; verses?: boolean };

export function ReadingText({ prayer = false, verses = false, style, ...props }: ReadingTextProps) {
  const [{ fontScale }] = useBreviarioPrefs();
  const colors = useBrisaColors();
  return (
    <Text
      {...props}
      style={[
        style,
        {
          color: colors.textPrimary,
          fontFamily: prayer ? typography.prayer : typography.reading,
          fontSize: 17 * fontScale,
          lineHeight: 28 * fontScale,
          textAlign: prayer && !verses ? 'justify' : 'left',
        },
      ]}
    />
  );
}
