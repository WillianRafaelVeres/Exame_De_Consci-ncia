import { ExamProfile, QuestionAudience, Vocation } from '../types';
import { getSetting, setSetting } from '../db/queries/settings';

const PROFILE_KEY = 'exam_profile';
const LAST_SUNDAY_KEY = 'exam_last_sunday_reviewed';

export const VOCATION_OPTIONS: { value: Vocation; label: string }[] = [
  { value: 'single', label: 'Solteiro(a)' },
  { value: 'dating', label: 'Namorando ou noivo(a)' },
  { value: 'married', label: 'Casado(a)' },
  { value: 'consecrated', label: 'Sacerdote ou consagrado(a)' },
];

export const EMPTY_PROFILE: ExamProfile = { vocation: null, hasChildren: false };

export async function getExamProfile(): Promise<ExamProfile> {
  const raw = await getSetting(PROFILE_KEY);
  if (!raw) return EMPTY_PROFILE;
  try {
    const parsed = JSON.parse(raw) as Partial<ExamProfile>;
    const vocation = VOCATION_OPTIONS.some((o) => o.value === parsed.vocation)
      ? (parsed.vocation as Vocation)
      : null;
    return { vocation, hasChildren: Boolean(parsed.hasChildren) };
  } catch {
    return EMPTY_PROFILE;
  }
}

export async function saveExamProfile(profile: ExamProfile): Promise<void> {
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

/** Data (AAAA-MM-DD) do domingo mais recente, contando hoje se for domingo. */
export function lastSundayISO(today = new Date()): string {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  d.setDate(d.getDate() - d.getDay());
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** O 3º mandamento aparece até o domingo mais recente ser examinado. */
export async function isLastSundayPending(): Promise<boolean> {
  return (await getSetting(LAST_SUNDAY_KEY)) !== lastSundayISO();
}

export async function markLastSundayReviewed(): Promise<void> {
  await setSetting(LAST_SUNDAY_KEY, lastSundayISO());
}
