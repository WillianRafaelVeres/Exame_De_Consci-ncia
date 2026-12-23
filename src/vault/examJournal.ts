import type { ExamProfile } from '../types';

export type ExamMode = 'daily' | 'confession';
export type PurposeReview = 'kept' | 'partly' | 'missed';
export type ExamSectionDraft = { sourceId: string; marks: string[]; note: string; forConfession: boolean };
export type ExamEntry = {
  id: string;
  date: string;
  mode: ExamMode;
  sections: ExamSectionDraft[];
  purpose: string;
  review?: PurposeReview;
  /** Exame interrompido antes do fim. Ausente nos exames concluídos, inclusive os da versão 2.0.2. */
  unfinished?: boolean;
};
export type ExamJournal = { version: 1; profile: ExamProfile; entries: ExamEntry[] };

const vocations = ['single', 'dating', 'married', 'consecrated'];
const reviews = ['kept', 'partly', 'missed'];
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const isId = (value: unknown): value is string => typeof value === 'string' && /^[a-z0-9_-]{1,80}$/i.test(value);
const isText = (value: unknown, limit: number): value is string => typeof value === 'string' && value.length <= limit;

export const isPurposeReview = (value: unknown): value is PurposeReview => reviews.some((review) => review === value);

export const EXAM_NOTE_LIMIT = 3000;
export const EXAM_PURPOSE_LIMIT = 500;

export function isExamProfile(value: unknown): value is ExamProfile {
  return isRecord(value) && (value.vocation === null || vocations.some((part) => part === value.vocation))
    && typeof value.hasChildren === 'boolean';
}

function isSection(value: unknown): value is ExamSectionDraft {
  return isRecord(value) && isId(value.sourceId) && Array.isArray(value.marks) && value.marks.every(isId)
    && new Set(value.marks).size === value.marks.length
    && isText(value.note, EXAM_NOTE_LIMIT) && typeof value.forConfession === 'boolean';
}

export function isExamEntry(value: unknown): value is ExamEntry {
  if (!isRecord(value) || !isId(value.id) || !isText(value.date, 10) || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)
    || (value.mode !== 'daily' && value.mode !== 'confession') || !isText(value.purpose, EXAM_PURPOSE_LIMIT)
    || (value.review !== undefined && !isPurposeReview(value.review))
    || (value.unfinished !== undefined && typeof value.unfinished !== 'boolean')
    || !Array.isArray(value.sections) || !value.sections.every(isSection)) return false;
  const date = new Date(value.date + 'T00:00:00Z');
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value.date
    && new Set(value.sections.map(({ sourceId }) => sourceId)).size === value.sections.length;
}

export function decodeExamJournal(payload: string | null): ExamJournal {
  if (payload === null) return { version: 1, profile: { vocation: null, hasChildren: false }, entries: [] };
  const journal: unknown = JSON.parse(payload);
  if (!isRecord(journal) || journal.version !== 1 || !isExamProfile(journal.profile)
      || !Array.isArray(journal.entries) || !journal.entries.every(isExamEntry)
      || new Set(journal.entries.map(({ id }) => id)).size !== journal.entries.length) {
    throw new Error('invalid-exam-journal');
  }
  return journal as ExamJournal;
}

export function lastDailyExamDate(journal: ExamJournal): string | null {
  return journal.entries.reduce<string | null>((latest, { mode, date, unfinished }) =>
    mode === 'daily' && !unfinished && (!latest || date > latest) ? date : latest, null);
}

export function pendingExamPurpose(journal: ExamJournal, date: string) {
  for (let index = journal.entries.length - 1; index >= 0; index--) {
    const entry = journal.entries[index];
    if (entry.purpose.trim()) return entry.date < date && !entry.review ? { id: entry.id, date: entry.date, text: entry.purpose } : null;
  }
  return null;
}

/** O que a pessoa já respondeu prevalece; a resposta antiga só completa o que falta. */
export function mergeLegacyProfile(current: ExamProfile | null, legacy: ExamProfile): ExamProfile {
  if (current === null) return legacy;
  return {
    vocation: current.vocation ?? legacy.vocation,
    hasChildren: current.hasChildren || legacy.hasChildren,
  };
}
