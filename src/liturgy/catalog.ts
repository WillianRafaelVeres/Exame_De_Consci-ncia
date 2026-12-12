export const liturgicalColors = ['white', 'red', 'green', 'violet', 'rose', 'black', 'gold'] as const;
export const readingKinds = ['reading', 'psalm', 'acclamation', 'gospel'] as const;

export type LiturgicalColor = typeof liturgicalColors[number];
type ReadingKind = typeof readingKinds[number];

export type Reading = {
  kind: ReadingKind;
  title: string;
  reference: string;
  // Each paragraph is assembled from reviewed verses, verse fragments or ranges.
  paragraphs: readonly (readonly string[])[];
};

export type MassForm = {
  id: string;
  name: string;
  referenceSource: string;
  readings: readonly Reading[];
};

export type LiturgicalDay = {
  date: string;
  title: string;
  color: LiturgicalColor;
  rank: string;
  season: string;
  forms: readonly MassForm[];
};

export type Catalog = {
  coverage: { from: string; to: string } | null;
  edition: string;
  editionCredit: string;
  calendarCredit: string;
  verses: Readonly<Record<string, string>>;
  days: readonly LiturgicalDay[];
};

type ResolvedReading = Omit<Reading, 'paragraphs'> & { paragraphs: string[] };
type ResolvedForm = Omit<MassForm, 'readings'> & { readings: ResolvedReading[] };
export type ResolvedDay = Omit<LiturgicalDay, 'forms'> & { forms: ResolvedForm[] };

export const verseKey = /^(?:[1-4])?[A-Za-z]+\.[1-9][0-9]{0,2}\.[1-9][0-9]{0,2}[a-z]?$/;
const verseRange = /^((?:[1-4])?[A-Za-z]+\.[1-9][0-9]{0,2})\.([1-9][0-9]{0,2})-([1-9][0-9]{0,2})$/;

function verseText(verses: Catalog['verses'], key: string): string {
  const text = Object.hasOwn(verses, key) ? verses[key] : undefined;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Versículo ausente ou vazio: ' + key);
  return text.trim();
}

function resolvePassage(verses: Catalog['verses'], passage: string): string {
  if (verseKey.test(passage)) return verseText(verses, passage);

  const range = verseRange.exec(passage);
  if (!range || Number(range[2]) >= Number(range[3])) {
    throw new Error('Recorte inválido: ' + passage);
  }

  const [, chapter, first, last] = range;
  const texts: string[] = [];
  for (let verse = Number(first); verse <= Number(last); verse += 1) {
    texts.push(verseText(verses, [chapter, verse].join('.')));
  }
  return texts.join(' ');
}

export function resolveDay(day: LiturgicalDay, verses: Catalog['verses']): ResolvedDay {
  const forms = day.forms.map((form) => ({
    ...form,
    readings: form.readings.map((reading) => {
      try {
        return {
          ...reading,
          paragraphs: reading.paragraphs.map((paragraph) =>
            paragraph.map((passage) => resolvePassage(verses, passage)).join(' ')),
        };
      } catch (error) {
        throw new Error([day.date, form.id, reading.reference, (error as Error).message].join(' · '));
      }
    }),
  }));
  return { ...day, forms };
}
