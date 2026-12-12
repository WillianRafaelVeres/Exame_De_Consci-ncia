import { questionKey, type ExamSource } from '../data/examContent';
import { confessionReadingSources } from './confessionReading';
import type { ExamProfile } from '../types';
import type { ExamEntry, ExamSectionDraft } from '../vault/examJournal';

export const emptySection = (sourceId: string): ExamSectionDraft => ({ sourceId, marks: [], note: '', forConfession: false });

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

export function groupExamNotes(entries: readonly ExamEntry[], onlyForConfession: boolean): NotesGroup[] {
  const groups = new Map<string, Map<string, number>>();
  for (const entry of entries) {
    for (const section of entry.sections) {
      if (onlyForConfession && !section.forConfession) continue;
      const source = confessionReadingSources.find(({ id }) => id === section.sourceId);
      if (!source) continue;
      const counts = groups.get(source.id) ?? new Map<string, number>();
      const questions = source.questions.filter(({ id }) => section.marks.includes(id)).map(({ text }) => text);
      for (const text of new Set([...questions, section.note.trim()].filter(Boolean))) {
        counts.set(text, (counts.get(text) ?? 0) + 1);
      }
      if (counts.size) groups.set(source.id, counts);
    }
  }

  return confessionReadingSources.flatMap(({ id, title }) => {
    const counts = groups.get(id);
    return counts ? [{ id, title, items: [...counts].map(([text, count]) => ({ text, count })) }] : [];
  });
}
