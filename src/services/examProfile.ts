import { ExamProfile, QuestionAudience, Vocation } from '../types';
import { getSetting, setSetting } from '../db/queries/settings';

const PROFILE_KEY = 'exam_profile';

export const VOCATION_OPTIONS: { value: Vocation; label: string }[] = [
  { value: 'single', label: 'Solteiro(a)' },
  { value: 'dating', label: 'Namorando ou noivo(a)' },
  { value: 'married', label: 'Casado(a)' },
  { value: 'consecrated', label: 'Sacerdote ou consagrado(a)' },
];

export type EditableExamProfile = ExamProfile & { childrenAnswered?: boolean };

export const EMPTY_PROFILE: EditableExamProfile = {
  vocation: null,
  hasChildren: false,
  childrenAnswered: false,
};

export async function getExamProfile(): Promise<EditableExamProfile> {
  const raw = await getSetting(PROFILE_KEY);
  if (!raw) return EMPTY_PROFILE;
  try {
    const parsed = JSON.parse(raw) as Partial<EditableExamProfile>;
    const vocation = VOCATION_OPTIONS.some((o) => o.value === parsed.vocation)
      ? (parsed.vocation as Vocation)
      : null;
    const hasChildren = parsed.hasChildren === true;
    return { vocation, hasChildren, childrenAnswered: parsed.childrenAnswered ?? hasChildren };
  } catch {
    return EMPTY_PROFILE;
  }
}

export async function saveExamProfile(profile: EditableExamProfile): Promise<void> {
  await setSetting(PROFILE_KEY, JSON.stringify(profile));
}

/** O perfil só filtra o exame depois que a pessoa escolhe um estado de vida. */
export function isProfileSet(profile: ExamProfile): boolean {
  return profile.vocation !== null;
}

/**
 * Uma pergunta sem público vale para todos. Com público, aparece se o estado
 * de vida bater, ou para quem tem filhos quando ela é de pais.
 * Sem perfil definido, tudo aparece (comportamento antigo).
 */
export function appliesToProfile(
  audience: QuestionAudience[] | undefined,
  profile: ExamProfile
): boolean {
  if (!audience || audience.length === 0) return true;
  if (!isProfileSet(profile)) return true;
  return audience.some(
    (item) =>
      item === profile.vocation || (item === 'parent' && profile.hasChildren)
  );
}
