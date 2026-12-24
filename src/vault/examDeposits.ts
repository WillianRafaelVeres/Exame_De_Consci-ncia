import { isExamEntry, isPurposeReview, type ExamEntry, type ExamJournal, type PurposeReview } from './examJournal';

/**
 * O exame é gravado sem abrir o Cofre: cada exame vira um depósito cifrado, sempre com a
 * mesma chave, que a gravação seguinte substitui. Ao abrir o Cofre, os depósitos entram no diário.
 */
export type ExamPurposeReview = { purposeId: string; value: PurposeReview };
export type ExamDeposit = { savedAt: number; entry: ExamEntry; review?: ExamPurposeReview };

export const examDepositKey = (entryId: string): string => 'exam-' + entryId;

export function encodeExamDeposit({ savedAt, entry, review }: ExamDeposit): string {
  return JSON.stringify({ version: 1, savedAt, entry, ...(review ? { review } : {}) });
}

export function decodeExamDeposit(payload: string | null): ExamDeposit | null {
  if (payload === null) return null;
  try {
    const value = JSON.parse(payload) as Partial<ExamDeposit> & { version?: unknown } | null;
    if (value?.version !== 1 || typeof value.savedAt !== 'number' || !isExamEntry(value.entry)) return null;
    const { savedAt, entry, review } = value;
    return review && typeof review.purposeId === 'string' && isPurposeReview(review.value)
      ? { savedAt, entry, review: { purposeId: review.purposeId, value: review.value } }
      : { savedAt, entry };
  } catch {
    return null;
  }
}

/** Reaplicar o mesmo depósito não duplica nada: vale a última gravação de cada exame. */
export function applyExamDeposits(journal: ExamJournal, deposits: readonly ExamDeposit[]): ExamJournal {
  if (!deposits.length) return journal;
  let entries = [...journal.entries];
  for (const { entry, review } of [...deposits].sort((a, b) => a.savedAt - b.savedAt)) {
    if (review) {
      entries = entries.map((previous) => previous.id === review.purposeId && previous.purpose
        ? { ...previous, review: review.value } : previous);
    }
    const index = entries.findIndex(({ id }) => id === entry.id);
    if (index < 0) entries.push(entry);
    else entries[index] = entries[index].review ? { ...entry, review: entries[index].review } : entry;
  }
  return { ...journal, entries };
}
