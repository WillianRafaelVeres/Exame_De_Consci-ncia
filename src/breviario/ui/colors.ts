/** Breviário — cores do texto litúrgico sobre o tema escuro do app. */
import { useBrisaAppearance, useBrisaColors } from '../../services/brisaPreferences';

export function useOfficeColors() {
  const colors = useBrisaColors();
  const paper = useBrisaAppearance() === 'paper';
  return {
    rubric: paper ? '#982D27' : '#D9776B',
    text: colors.textPrimary,
    latin: paper ? '#5E4672' : '#C8B5E1',
    muted: colors.textMuted,
    draftMark: paper ? '#98723B' : 'rgba(201,146,76,0.55)',
    draftBg: paper ? 'rgba(152,114,59,0.08)' : 'rgba(201,146,76,0.07)',
  };
}
