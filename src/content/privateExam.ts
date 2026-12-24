import { questionKey, type ExamSource } from '../data/examContent';
import { confessionReadingSources } from './confessionReading';
import type { ExamProfile } from '../types';
import type { ExamEntry, ExamMode, ExamSectionDraft } from '../vault/examJournal';

/** O que for marcado vai para a preparação da confissão, a não ser que a pessoa retire a seção. */
export const emptySection = (sourceId: string): ExamSectionDraft => ({ sourceId, marks: [], note: '', forConfession: true });

export function buildExamEntry({ id, date, mode, sections, purpose, finished }: {
  id: string; date: string; mode: ExamMode; sections: readonly ExamSectionDraft[]; purpose: string; finished: boolean;
}): ExamEntry {
  return {
    id, date, mode, purpose: purpose.trim(),
    sections: sections.filter(({ marks, note }) => marks.length > 0 || note.trim())
      .map((section) => ({ ...section, note: section.note.trim(), forConfession: mode === 'confession' || section.forConfession })),
    ...(finished ? {} : { unfinished: true }),
  };
}

export function questionsForExam(source: ExamSource, profile: ExamProfile | null) {
  return source.questions.filter(({ audience }) => !audience?.length || (profile !== null &&
    audience.some((item) => item === 'parent' ? profile.hasChildren : item === profile.vocation)));
}

export function markedQuestionKeys(sections: readonly ExamSectionDraft[]) {
  return sections.flatMap(({ sourceId, marks }) => marks.map((id) => questionKey(sourceId, id)));
}

type NotesGroup = {
  id: string;
  title: string;
  items: { text: string; count: number }[];
};

/** `other` traz o que a pessoa não marcou para levar à confissão. O exame para a confissão entra sempre. */
export function groupExamNotes(entries: readonly ExamEntry[], scope: 'all' | 'confession' | 'other'): NotesGroup[] {
  // Conta os dias, e não os exames: refazer o exame no mesmo dia não repete a falta.
  const groups = new Map<string, Map<string, Set<string>>>();
  for (const entry of entries) {
    for (const section of entry.sections) {
      const forConfession = section.forConfession || entry.mode === 'confession';
      if (scope !== 'all' && forConfession !== (scope === 'confession')) continue;
      const source = confessionReadingSources.find(({ id }) => id === section.sourceId);
      if (!source) continue;
      const counts = groups.get(source.id) ?? new Map<string, Set<string>>();
      const questions = source.questions.filter(({ id }) => section.marks.includes(id)).map(({ text }) => text);
      for (const text of new Set([...questions, section.note.trim()].filter(Boolean))) {
        counts.set(text, (counts.get(text) ?? new Set()).add(entry.date));
      }
      if (counts.size) groups.set(source.id, counts);
    }
  }

  return confessionReadingSources.flatMap(({ id, title }) => {
    const counts = groups.get(id);
    return counts ? [{ id, title, items: [...counts].map(([text, days]) => ({ text, count: days.size })) }] : [];
  });
}
