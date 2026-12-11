import { useFonts } from 'expo-font';
import { Almendra_400Regular } from '@expo-google-fonts/almendra/400Regular';
import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular';
import { Lora_600SemiBold } from '@expo-google-fonts/lora/600SemiBold';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { typography } from '../constants/typography';

export function useBrisaFonts() {
  return useFonts({
    [typography.interface]: PlusJakartaSans_400Regular,
    [typography.semibold]: PlusJakartaSans_600SemiBold,
    [typography.bold]: PlusJakartaSans_700Bold,
    [typography.reading]: Lora_400Regular,
    [typography.readingHeading]: Lora_600SemiBold,
    [typography.prayer]: Almendra_400Regular,
  });
}
