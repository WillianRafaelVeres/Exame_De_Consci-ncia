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
  background: '#10141B',
  backgroundAlt: '#161A25',
  card: '#191D29',
  cardElevated: '#221E33',
  cardSoft: '#2A213C',
  cardBorder: '#312B44',
  textPrimary: '#F4ECDF',
  textSecondary: '#C8BCCF',
  textMuted: '#93889D',
  accent: '#E3C48C',
  accentDark: '#BA9762',
  accentSoft: '#F2DEC0',
  purple: '#785D96',
  purpleSoft: '#C2A8DB',
  success: '#79B884',
  error: '#E48981',
  onAccent: '#16131E',
};

const paperColors: typeof nightColors = {
  ...nightColors,
  background: '#F3EDE2',
  backgroundAlt: '#FFFDF9',
  card: '#FFFDF9',
  cardElevated: '#F5EEF9',
  cardSoft: '#EFE6F7',
  cardBorder: '#DDD1E5',
  textPrimary: '#1F1B26',
  textSecondary: '#4E465C',
  textMuted: '#766D85',
  accent: '#946624',
  accentDark: '#734E18',
  accentSoft: '#E7C992',
  onAccent: '#FFFDF9',
  purple: '#60467A',
  purpleSoft: '#6C4F8A',
  success: '#347644',
  error: '#A63A32',
};

type BrisaTokens = {
  screenGradient: readonly [string, string, string, string];
  screenLocations: readonly [number, number, number, number];
  heroGradient: readonly [string, string, string];
  purpleCardGradient: readonly [string, string];
  heroBorder: string;
  goldBorder: string;
  heroTitle: string;
  heroSub: string;
  heroPillBg: string;
  heroPillText: string;
  heroBtnBg: string;
  heroBtnText: string;
  accentSoftBg: string;
  purpleSoftBg: string;
  successBg: string;
  graveBg: string;
  primaryBtnBg: string;
  primaryBtnText: string;
  secondaryBtnBg: string;
  secondaryBtnBorder: string;
  secondaryBtnText: string;
};

const nightTokens: BrisaTokens = {
  screenGradient: ['#322447', '#211B31', '#131620', '#10141B'],
  screenLocations: [0, 0.28, 0.56, 1],
  heroGradient: ['#43305C', '#563F73', '#3D2E54'],
  purpleCardGradient: ['#34264A', '#221C32'],
  heroBorder: 'rgba(227, 196, 140, 0.32)',
  goldBorder: 'rgba(227, 196, 140, 0.30)',
  heroTitle: '#FCF6EC',
  heroSub: '#E4D8EC',
  heroPillBg: 'rgba(255, 255, 255, 0.13)',
  heroPillText: '#F2DEC0',
  heroBtnBg: '#E3C48C',
  heroBtnText: '#181320',
  accentSoftBg: 'rgba(227, 196, 140, 0.14)',
  purpleSoftBg: 'rgba(145, 113, 181, 0.22)',
  successBg: 'rgba(121, 184, 132, 0.16)',
  graveBg: 'rgba(228, 137, 129, 0.15)',
  primaryBtnBg: '#E3C48C',
  primaryBtnText: '#16131E',
  secondaryBtnBg: '#251F38',
  secondaryBtnBorder: 'rgba(194, 168, 219, 0.30)',
  secondaryBtnText: '#F4ECDF',
};

const paperTokens: BrisaTokens = {
  screenGradient: ['#DFD1EC', '#EAE0EF', '#F2ECE3', '#F3EDE2'],
  screenLocations: [0, 0.25, 0.52, 1],
  heroGradient: ['#5B4374', '#6D518A', '#4F3A66'],
  purpleCardGradient: ['#EFE6F7', '#F9F4FC'],
  heroBorder: 'rgba(217, 184, 124, 0.48)',
  goldBorder: 'rgba(154, 108, 39, 0.34)',
  heroTitle: '#FFFBF4',
  heroSub: '#EDE2F5',
  heroPillBg: 'rgba(255, 255, 255, 0.18)',
  heroPillText: '#F7E5C4',
  heroBtnBg: '#E7C992',
  heroBtnText: '#20172B',
  accentSoftBg: 'rgba(148, 102, 36, 0.12)',
  purpleSoftBg: 'rgba(96, 70, 122, 0.12)',
  successBg: 'rgba(52, 118, 68, 0.14)',
  graveBg: 'rgba(166, 58, 50, 0.11)',
  primaryBtnBg: '#5B4374',
  primaryBtnText: '#FFFDF9',
  secondaryBtnBg: '#FFFDF9',
  secondaryBtnBorder: 'rgba(96, 70, 122, 0.30)',
  secondaryBtnText: '#2F243B',
};

export function useBrisaColors() {
  return useBrisaAppearance() === 'paper' ? paperColors : nightColors;
}

export function useBrisaTokens() {
  return useBrisaAppearance() === 'paper' ? paperTokens : nightTokens;
}
