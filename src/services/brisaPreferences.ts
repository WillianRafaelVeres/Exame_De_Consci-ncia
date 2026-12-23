import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { theme } from '../constants/theme';
import type { ExamProfile } from '../types';
import { isExamProfile, mergeLegacyProfile } from '../vault/examJournal';
import { getJson, setJson } from './storage';

export interface BrisaPreferences {
  appearance: 'dark' | 'paper' | 'system';
  calendar: 'current' | '1962';
  rosaryGroups: 3 | 4;
  onboardingComplete: boolean;
  reduceMotion: boolean;
  /** Estilo de vida usado pelo exame. Nulo enquanto a pessoa não respondeu. */
  examProfile: ExamProfile | null;
  /** Verdadeiro depois que o estilo de vida guardado pela versão 2.0.2 foi aproveitado uma vez. */
  legacyProfileAdopted: boolean;
}

const defaults: BrisaPreferences = {
  appearance: 'dark',
  calendar: 'current',
  rosaryGroups: 4,
  onboardingComplete: false,
  reduceMotion: false,
  examProfile: null,
  legacyProfileAdopted: false,
};

const key = 'brisa:preferences';
let hydration: Promise<void> | undefined;
let writes = Promise.resolve();

type PreferencesState = {
  preferences: BrisaPreferences;
  ready: boolean;
  update: (patch: Partial<BrisaPreferences>) => Promise<void>;
};

function normalize(saved: Partial<BrisaPreferences>): BrisaPreferences {
  return {
    appearance: saved.appearance === 'paper' || saved.appearance === 'system'
      ? saved.appearance
      : 'dark',
    calendar: saved.calendar === '1962' ? '1962' : 'current',
    rosaryGroups: saved.rosaryGroups === 3 ? 3 : 4,
    onboardingComplete: saved.onboardingComplete === true,
    reduceMotion: saved.reduceMotion === true,
    examProfile: isExamProfile(saved.examProfile)
      ? { vocation: saved.examProfile.vocation, hasChildren: saved.examProfile.hasChildren }
      : null,
    legacyProfileAdopted: saved.legacyProfileAdopted === true,
  };
}

const usePreferencesStore = create<PreferencesState>((set, get) => ({
  preferences: defaults,
  ready: false,
  update(patch) {
    const write = writes.then(async () => {
      await hydrate();
      const preferences = normalize({ ...get().preferences, ...patch });
      await setJson(key, preferences);
      set({ preferences });
    });
    writes = write.catch(() => undefined);
    return write;
  },
}));

function hydrate(): Promise<void> {
  if (!hydration) {
    hydration = getJson<Partial<BrisaPreferences>>(key)
      .then((saved) => {
        usePreferencesStore.setState({ preferences: saved ? normalize(saved) : defaults });
      })
      .catch((error: unknown) => {
        hydration = undefined;
        throw error;
      })
      .finally(() => usePreferencesStore.setState({ ready: true }));
  }
  return hydration;
}

/**
 * Aproveita, uma única vez, o estilo de vida que a versão 2.0.2 guardava no Cofre. Uma resposta
 * nova prevalece; só o que ainda não foi respondido é completado com a resposta antiga.
 */
export async function adoptExamProfile(profile: ExamProfile): Promise<void> {
  if (profile.vocation === null && !profile.hasChildren) return;
  await hydrate();
  const { preferences, update } = usePreferencesStore.getState();
  if (preferences.legacyProfileAdopted) return;
  await update({
    examProfile: mergeLegacyProfile(preferences.examProfile, profile),
    legacyProfileAdopted: true,
  });
}

export function useBrisaPreferences() {
  const state = usePreferencesStore();
  useEffect(() => {
    void hydrate().catch(() => undefined);
  }, []);
  return state;
}

export function useBrisaAppearance(): 'dark' | 'paper' {
  const appearance = usePreferencesStore((state) => state.preferences.appearance);
  const system = useColorScheme();
  useEffect(() => {
    void hydrate().catch(() => undefined);
  }, []);
  return appearance === 'system' ? (system === 'light' ? 'paper' : 'dark') : appearance;
}

const nightColors = {
  ...theme.colors,
  card: '#191F28',
  cardElevated: '#222936',
  cardSoft: '#282136',
  cardBorder: '#2E3746',
  textMuted: '#94897D',
  purpleSoft: '#A692B8',
  onAccent: '#11151A',
};

const paperColors: typeof nightColors = {
  ...nightColors,
  background: '#F3ECE0',
  backgroundAlt: '#FBF8F1',
  card: '#EAE0CE',
  cardElevated: '#EFE7D8',
  cardSoft: '#E5DCE6',
  cardBorder: '#D4C6AE',
  textPrimary: '#16202C',
  textSecondary: '#3F4B5B',
  textMuted: '#5F6875',
  accent: '#8F6629',
  accentDark: '#6E4D1D',
  accentSoft: '#D9BB89',
  onAccent: '#FBF8F1',
  purple: '#5A456B',
  purpleSoft: '#6D587E',
  error: '#9E3228',
};

export function useBrisaColors() {
  return useBrisaAppearance() === 'paper' ? paperColors : nightColors;
}
