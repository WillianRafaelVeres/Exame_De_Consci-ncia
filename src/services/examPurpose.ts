import { getJson, setJson } from './storage';
import { todayISO } from '../utils/date';

export type PurposeReview = 'kept' | 'partly' | 'missed';

/** Propósito concreto escolhido no fim de um exame. */
export interface ExamPurpose {
  id: string;
  date: string;
  text: string;
  review?: PurposeReview;
  reviewedAt?: string;
}

const PURPOSES_KEY = 'custodia:exam_purposes';
const MAX_KEPT = 60;

export const PURPOSE_REVIEW_OPTIONS: { value: PurposeReview; label: string; reply: string }[] = [
  { value: 'kept', label: 'Cumpri', reply: 'Graças a Deus! Continue firme.' },
  { value: 'partly', label: 'Em parte', reply: 'Cada passo conta. Persevere com paciência.' },
  { value: 'missed', label: 'Não cumpri', reply: 'Recomece com confiança e peça a ajuda de Deus.' },
];

async function loadPurposes(): Promise<ExamPurpose[]> {
  return (await getJson<ExamPurpose[]>(PURPOSES_KEY)) ?? [];
}

async function latestPurpose(): Promise<ExamPurpose | null> {
  const purposes = await loadPurposes();
  return purposes.length ? purposes[purposes.length - 1] : null;
}

export async function addPurpose(text: string): Promise<void> {
  const trimmed = text.trim();
  if (!trimmed) return;
  const purposes = await loadPurposes();
  purposes.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    date: todayISO(),
    text: trimmed,
  });
  await setJson(PURPOSES_KEY, purposes.slice(-MAX_KEPT));
}

/**
 * O propósito mais recente ainda sem avaliação, feito antes de hoje.
 * Um propósito de hoje ainda não teve tempo de ser vivido.
 */
export async function getPendingPurpose(): Promise<ExamPurpose | null> {
  const latest = await latestPurpose();
  if (!latest || latest.review || latest.date === todayISO()) return null;
  return latest;
}

/** O propósito mais recente que não foi cumprido por inteiro. */
export async function getLastUnfinishedPurpose(): Promise<ExamPurpose | null> {
  const latest = await latestPurpose();
  return latest && (latest.review === 'partly' || latest.review === 'missed')
    ? latest
    : null;
}

export async function reviewPurpose(id: string, review: PurposeReview): Promise<void> {
  const purposes = await loadPurposes();
  const index = purposes.findIndex((purpose) => purpose.id === id);
  if (index === -1) return;
  purposes[index] = { ...purposes[index], review, reviewedAt: todayISO() };
  await setJson(PURPOSES_KEY, purposes);
}
