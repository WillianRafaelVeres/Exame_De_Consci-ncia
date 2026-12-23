import { useEffect } from 'react';
import { create } from 'zustand';
import { lastDailyExamDate, pendingExamPurpose, type ExamJournal } from '../vault/examJournal';
import { adoptExamProfile } from './brisaPreferences';
import { getJson, setJson } from './storage';

/** Somente datas, para o Início e o Exame não dependerem do Cofre. Nenhum conteúdo do exame entra aqui. */
export type ExamStatus = {
  /** Data do último exame diário concluído. */
  lastDaily: string | null;
  /** Data do exame cujo propósito ainda não foi revisto. */
  purposeFrom: string | null;
};

const key = 'brisa:exam';
const empty: ExamStatus = { lastDaily: null, purposeFrom: null };
const useStatusStore = create<ExamStatus>(() => empty);
let hydration: Promise<void> | undefined;
let writes = Promise.resolve();

const asDate = (value: unknown): string | null =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;

function hydrate(): Promise<void> {
  hydration ??= getJson<Partial<ExamStatus>>(key)
    .then((saved) => useStatusStore.setState({ lastDaily: asDate(saved?.lastDaily), purposeFrom: asDate(saved?.purposeFrom) }))
    .catch((error: unknown) => {
      hydration = undefined;
      throw error;
    });
  return hydration;
}

export function updateExamStatus(change: (current: ExamStatus) => ExamStatus): Promise<void> {
  const write = writes.then(async () => {
    await hydrate();
    const { lastDaily, purposeFrom } = change(useStatusStore.getState());
    await setJson(key, { lastDaily, purposeFrom });
    useStatusStore.setState({ lastDaily, purposeFrom });
  });
  writes = write.catch(() => undefined);
  return write;
}

export function useExamStatus(): ExamStatus {
  const status = useStatusStore();
  useEffect(() => { void hydrate().catch(() => undefined); }, []);
  return status;
}

/** A cada abertura do Cofre, traz para as preferências o que a versão 2.0.2 guardava dentro dele. */
export async function syncFromJournal(journal: ExamJournal): Promise<void> {
  await adoptExamProfile(journal.profile);
  const stored = lastDailyExamDate(journal);
  await updateExamStatus(({ lastDaily }) => ({
    lastDaily: stored && (!lastDaily || stored > lastDaily) ? stored : lastDaily,
    purposeFrom: pendingExamPurpose(journal, '9999-12-31')?.date ?? null,
  }));
}
