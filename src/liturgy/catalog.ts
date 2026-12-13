export const liturgicalColors = ['white', 'red', 'green', 'violet', 'rose', 'black', 'gold'] as const;
export const readingKinds = ['reading', 'psalm', 'acclamation', 'gospel'] as const;
export const licenseStatuses = ['autorizado', 'dominio_publico', 'pendente'] as const;

export type LiturgicalColor = typeof liturgicalColors[number];
type ReadingKind = typeof readingKinds[number];
type Review = 'conferido' | 'pendente';
type PsalmNumbering = 'vulgate' | 'hebrew';
type ReferenceStatus = 'a_conferir';

// Uma edição de texto. Os versículos ficam na fonte, para duas edições nunca se misturarem.
export type VerseEvidence = { edition: string; credit: string; reference: string };

export type TextSource = {
  id: string;
  edition: string;
  credit: string;
  psalmNumbering: PsalmNumbering;
  // Código do livro nas chaves quando difere da abreviatura da referência (ex.: Sl -> Ps).
  books?: Readonly<Record<string, string>>;
  // Último versículo de capítulos atravessados por um recorte (ex.: "Mt.9": 38).
  chapterEnds?: Readonly<Record<string, number>>;
  license: { status: typeof licenseStatuses[number]; evidence?: string; checkedOn?: string };
  // Escolha editorial do responsável pelo app. Sem ela o texto não é exibido.
  approval: { by: string; on: string } | null;
  verses: Readonly<Record<string, string>>;
  verseEvidence?: Readonly<Record<string, VerseEvidence>>;
};

export type RelatedReference = {
  label: 'Forma breve' | 'Alternativa' | 'Continuação';
  reference: string;
  condition?: string;
  referenceSource?: string;
  referenceStatus?: ReferenceStatus;
  psalm?: { vulgate: number; hebrew: number };
  canticle?: boolean;
  sourceId?: string;
  paragraphs?: readonly (readonly string[])[];
  cuts?: Reading['cuts'];
  numbering?: Reading['numbering'];
};

export type Reading = {
  kind: ReadingKind;
  title: string;
  reference: string;
  referenceSource?: string;
  normalizedReference?: string;
  referenceStatus?: ReferenceStatus;
  response?: string;
  relatedReferences?: readonly RelatedReference[];
  // Texto: ausente quando só a referência é conhecida.
  sourceId?: string;
  // Cada parágrafo é montado com versículos, fragmentos ou intervalos já revisados.
  paragraphs?: readonly (readonly string[])[];
  psalm?: { vulgate: number; hebrew: number };
  canticle?: boolean;
  // Um registro por fragmento de versículo usado (chave terminada em letra).
  cuts?: readonly { passage: string; status: Review }[];
  // Só quando a edição numera os versículos de outro modo que a referência.
  numbering?: { note: string; status: Review; reference?: string };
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
  color: LiturgicalColor | null;
  rank: string;
  season: string;
  forms: readonly MassForm[];
};

export type Catalog = {
  schemaVersion: 2;
  // Marca pacotes de teste. O app nunca os exibe e o importador os recusa.
  fictional?: boolean;
  coverage: { from: string; to: string } | null;
  calendarCredit: string;
  /** Com este indicador, dias sem registro dentro do período são lacunas declaradas. */
  partialCoverage?: true;
  sources: readonly TextSource[];
  days: readonly LiturgicalDay[];
};

type ResolvedVariant = Omit<RelatedReference, 'sourceId' | 'paragraphs'> & {
  text?: Pick<ResolvedReading, 'paragraphs' | 'source' | 'evidence'>;
};

export type ResolvedReading = {
  kind: ReadingKind;
  title: string;
  reference: string;
  referenceStatus?: ReferenceStatus;
  response?: string;
  relatedReferences?: readonly ResolvedVariant[];
  paragraphs: string[] | null;
  source: { id: string; edition: string; credit: string } | null;
  evidence?: readonly VerseEvidence[];
};
export type ResolvedForm = Omit<MassForm, 'readings'> & {
  readings: ResolvedReading[];
  completeness: 'completa' | 'parcial' | 'referencias';
};
export type ResolvedDay = Omit<LiturgicalDay, 'forms'> & { forms: ResolvedForm[] };

export type DayQuery =
  | { status: 'sem_pacote' }
  | { status: 'fora_da_cobertura'; coverage: { from: string; to: string } }
  | { status: 'sem_referencias' }
  | { status: 'dia'; day: ResolvedDay };

export const verseKey = /^(?:[1-4])?[A-Za-z]+\.[1-9][0-9]{0,2}\.[1-9][0-9]{0,2}[a-z]{0,6}$/;
const verseRange = /^((?:[1-4])?[A-Za-z]+\.[1-9][0-9]{0,2})\.([1-9][0-9]{0,2})-([1-9][0-9]{0,2})$/;

function verseText(verses: TextSource['verses'], key: string): string {
  const text = Object.hasOwn(verses, key) ? verses[key] : undefined;
  if (typeof text !== 'string' || !text.trim()) throw new Error('Versículo ausente ou vazio: ' + key);
  return text.trim();
}

function rangeOf(passage: string): { chapter: string; first: number; last: number } {
  const range = verseRange.exec(passage);
  if (!range || Number(range[2]) >= Number(range[3])) throw new Error('Recorte inválido: ' + passage);
  return { chapter: range[1], first: Number(range[2]), last: Number(range[3]) };
}

function resolvePassage(verses: TextSource['verses'], passage: string): string {
  if (verseKey.test(passage)) return verseText(verses, passage);

  const { chapter, first, last } = rangeOf(passage);
  const texts: string[] = [];
  for (let verse = first; verse <= last; verse += 1) {
    texts.push(verseText(verses, [chapter, verse].join('.')));
  }
  return texts.join(' ');
}

export function resolveParagraphs(reading: Reading, verses: TextSource['verses']): string[] {
  return (reading.paragraphs ?? []).map((paragraph) =>
    paragraph.map((passage) => resolvePassage(verses, passage)).join(' '));
}

// Números hebraicos que correspondem a um salmo da numeração grega/vulgata.
export function hebrewPsalms(vulgate: number): number[] {
  if (!Number.isInteger(vulgate) || vulgate < 1 || vulgate > 150) return [];
  if (vulgate <= 8 || vulgate >= 148) return [vulgate];
  if (vulgate === 9) return [9, 10];
  if (vulgate <= 112) return [vulgate + 1];
  if (vulgate === 113) return [114, 115];
  if (vulgate <= 115) return [116];
  if (vulgate <= 145) return [vulgate + 1];
  return [147];
}

type Point = { chapter: number; verse: number; parts: string };
export type ParsedReference = {
  book: string;
  psalmNumbers: number[] | null;
  ranges: { start: Point; end: Point }[];
};

// Livros de um só capítulo, citados sem o número dele.
const singleChapterBooks = new Set(['Ab', 'Fm', 'Jd', '2Jo', '3Jo']);
// Só uma outra referência ou a resposta cabem entre parênteses, nunca texto corrido.
const annotation = /\s*\((?:R\.\s*[0-9]{1,3}[a-z]{0,4}|(?:[1-3]\s?)?[A-Za-zÀ-ú]{1,8}\s*[0-9]{1,3},[0-9a-z.\-]{1,30})\)\s*$/;

// Lê "Is 61,1-2a.10-11", "Sl 24(25),4bc-5ab.6", "Mt 9,35–10,1.6-8" e "Cf. Is 61,1 (Lc 4,18)".
export function parseReference(reference: string): ParsedReference | null {
  if (typeof reference !== 'string' || reference.length > 90) return null;
  const clean = reference
    .replace(/[\u2012-\u2015\u2212]/g, '-')
    .replace(/^\s*cf\.\s*/i, '')
    .replace(/^C[âa]nt\.?:\s*/i, '')
    .replace(/(\d[a-z]{0,4})\s+e\s+(?=\d)/g, '$1.')
    .replace(annotation, '')
    .trim();
  // Ester 4: o lecionário omite o número 17 antes dos incisos seguintes.
  const numbered = /^Est\.?\s+4,17n\.p-r\.aa-bb\.gg-hh$/.test(clean)
    ? 'Est 4,17n.17p.17q.17r.17aa.17bb.17gg.17hh' : clean;
  const psalm = /^(?:Sl\.?|Salmo)\s*([0-9]{1,3})[AB]?\s*(?:\(\s*([0-9]{1,3})[AB]?\s*\))?[AB]?\s*,(.+)$/i.exec(numbered);
  const other = psalm ? null : /^((?:[1-3]\s?)?[A-Za-zÀ-ú]{1,8})\.?\s+([0-9].*)$/.exec(numbered);
  if (!psalm && !other) return null;

  const book = psalm ? 'Sl' : other![1].replace(/\s/g, '');
  let body = psalm ? psalm[3] : other![2];
  if (/\d[a-z]{0,4}\s+(?=\d)/i.test(body)) return null;
  if (!psalm && singleChapterBooks.has(book) && !body.includes(',')) body = '1,' + body;
  const psalmNumbers = psalm ? [psalm[1], psalm[2]].filter(Boolean).map(Number) : null;
  const ranges: ParsedReference['ranges'] = [];
  for (const block of body.split(';')) {
    let chapter = psalm ? 0 : NaN;
    for (const piece of block.replace(/\s+/g, '').split('.')) {
      const match = /^(?:([1-9][0-9]{0,2}),)?([1-9][0-9]{0,2})([a-z]{0,4})(?:-(?:([1-9][0-9]{0,2}),)?([1-9][0-9]{0,2})([a-z]{0,4}))?$/.exec(piece);
      if (!match || (psalm && (match[1] || match[4]))) return null;
      const [, startChapter, first, firstParts, endChapter, last, lastParts] = match;
      if (startChapter) chapter = Number(startChapter);
      if (Number.isNaN(chapter)) return null;
      const start = { chapter, verse: Number(first), parts: firstParts };
      if (endChapter) chapter = Number(endChapter);
      const end = last ? { chapter, verse: Number(last), parts: lastParts } : start;
      if (end.chapter < start.chapter || (end.chapter === start.chapter && end.verse < start.verse)) return null;
      ranges.push({ start, end });
    }
  }
  return ranges.length ? { book, psalmNumbers, ranges } : null;
}

// Permite corrigir só a pontuação de uma lista com capítulos de salmo ou de outro livro.
export function equivalentReferenceNotation(published: string, normalized: string): boolean {
  if (!parseReference(normalized) || parseReference(published)) return false;
  const comma = published.indexOf(',');
  if (comma < 0 || published.slice(0, comma) !== normalized.split(',')[0]) return false;
  const head = published.slice(0, comma + 1);
  const body = published.slice(comma + 1);
  const withPoints = body.replace(/,/g, '.');
  const withMissingPoint = body.replace(/(\d[a-z]{0,4}) (?=[1-9]\d{0,2}[a-z]{1,4}(?:$|[.;]))/g, '$1.');
  return head + withPoints === normalized || head + withMissingPoint === normalized;
}

// Dois salmos na mesma leitura, com a numeração dupla preservada em cada parte.
export function parseCombinedPsalm(reference: string): ParsedReference[] | null {
  if (typeof reference !== 'string') return null;
  const parts = reference.split(/(?:;\s*|\s+e\s+)(?=(?:Sl\.?\s*)?\d{1,3}\(\d{1,3}[AB]?\)\s*,)/i);
  if (parts.length !== 2) return null;
  const parsed = [parseReference(parts[0]), parseReference(/^Sl\.?\s/i.test(parts[1]) ? parts[1] : 'Sl ' + parts[1])];
  if (parsed.some((part) => !part || part.psalmNumbers?.length !== 2 ||
      !hebrewPsalms(part.psalmNumbers[0]).includes(part.psalmNumbers[1]))) return null;
  if (parsed[0]!.psalmNumbers![0] === parsed[1]!.psalmNumbers![0]) return null;
  return parsed as ParsedReference[];
}

export function combinedPsalmMatches(reading: Reading, parts: ParsedReference[], source: TextSource): boolean {
  const passages = (reading.paragraphs ?? []).flat();
  let offset = 0;
  for (const part of parts) {
    const chapter = part.psalmNumbers![source.psalmNumbering === 'vulgate' ? 0 : 1];
    let end = offset;
    while (end < passages.length && Number(passages[end].split('.')[1]) === chapter) end++;
    const matched = { ...reading, paragraphs: [passages.slice(offset, end)] };
    if (end === offset || !passagesMatchReference(matched, part, source, chapter)) return false;
    offset = end;
  }
  return offset === passages.length;
}

type Atom = { chapter: number; verse: number; part: string };

function atomsOfPoint({ chapter, verse, parts }: Point): Atom[] {
  return (parts ? [...parts] : ['']).map((part) => ({ chapter, verse, part }));
}

function atomsOfPassage(passage: string): Atom[] {
  if (verseKey.test(passage)) {
    const [, chapter, tail] = passage.split('.');
    const [, verse, parts] = /^([0-9]+)([a-z]*)$/.exec(tail)!;
    return atomsOfPoint({ chapter: Number(chapter), verse: Number(verse), parts });
  }
  const { chapter, first, last } = rangeOf(passage);
  const number = Number(chapter.split('.')[1]);
  return Array.from({ length: last - first + 1 }, (_, index) => ({ chapter: number, verse: first + index, part: '' }));
}

// Confere se os recortes são do livro da referência e a reproduzem, na ordem e sem sobra.
export function passagesMatchReference(
  reading: Reading, parsed: ParsedReference, source: TextSource, psalmChapter?: number,
): boolean {
  const passages = (reading.paragraphs ?? []).flat();
  const book = source.books?.[parsed.book] ?? parsed.book;
  if (passages.some((passage) => passage.split('.')[0] !== book)) return false;

  const expected: Atom[] = [];
  for (const { start, end } of parsed.ranges) {
    const first = { ...start, chapter: psalmChapter ?? start.chapter };
    const last = { ...end, chapter: psalmChapter ?? end.chapter };
    expected.push(...atomsOfPoint(first));
    if (start === end) continue;
    let { chapter, verse } = first;
    while (chapter < last.chapter) {
      const lastVerse = source.chapterEnds?.[book + '.' + chapter];
      if (!lastVerse || lastVerse < verse) return false;
      while (verse < lastVerse) expected.push({ chapter, verse: ++verse, part: '' });
      chapter += 1;
      verse = 0;
      // O versículo final do intervalo entra depois, com as suas letras.
    }
    while (verse + 1 < last.verse) expected.push({ chapter, verse: ++verse, part: '' });
    if (first.chapter !== last.chapter || first.verse !== last.verse || first.parts !== last.parts) {
      expected.push(...atomsOfPoint(last));
    }
  }

  const atoms = passages.flatMap(atomsOfPassage);
  return atoms.length === expected.length && atoms.every((atom, index) =>
    atom.chapter === expected[index].chapter && atom.verse === expected[index].verse && atom.part === expected[index].part);
}

export function sourceCanBeShown(source: TextSource): boolean {
  return (source.license.status === 'autorizado' || source.license.status === 'dominio_publico')
    && !!source.license.evidence?.trim() && !!source.approval?.by?.trim();
}

function resolveReading(reading: Reading, sources: readonly TextSource[]): ResolvedReading {
  const { kind, title, reference, referenceStatus, response, relatedReferences } = reading;
  const variants = relatedReferences?.map(({ sourceId, paragraphs, ...variant }) => {
    if (!sourceId || !paragraphs) return variant;
    const resolved = resolveReading({ ...variant, kind, title, sourceId, paragraphs }, sources);
    return resolved.paragraphs ? { ...variant, text: { paragraphs: resolved.paragraphs,
      source: resolved.source, evidence: resolved.evidence } } : variant;
  });
  const base = { kind, title, reference, referenceStatus, response, relatedReferences: variants, paragraphs: null, source: null };
  if (referenceStatus === 'a_conferir') return base;
  try {
    const source = sources.find(({ id }) => id === reading.sourceId);
    if (!source || !reading.paragraphs?.length || !sourceCanBeShown(source)) return base;
    if (reading.numbering && reading.numbering.status !== 'conferido') return base;
    if (reading.cuts?.some(({ status }) => status !== 'conferido')) return base;
    const reviewed = new Set(reading.cuts?.map(({ passage }) => passage));
    if (reading.paragraphs.flat().some((passage) => /[a-z]$/.test(passage) && !reviewed.has(passage))) return base;
    const proofs = reading.paragraphs.flat().flatMap((passage) => {
      const proof = source.verseEvidence?.[passage];
      return proof ? [proof] : [];
    });
    const evidence = [...new Map(proofs.map((proof) => [proof.credit, proof])).values()];
    return {
      ...base,
      ...(evidence.length ? { evidence } : {}),
      paragraphs: resolveParagraphs(reading, source.verses),
      source: { id: source.id, edition: source.edition, credit: source.credit },
    };
  } catch {
    // Texto incompleto nunca é mostrado pela metade: fica só a referência.
    return base;
  }
}

export function resolveDay(day: LiturgicalDay, sources: readonly TextSource[]): ResolvedDay {
  const forms = day.forms.map((form) => {
    const readings = form.readings.map((reading) => resolveReading(reading, sources));
    const withText = readings.filter(({ paragraphs }) => paragraphs).length;
    const continuations = readings.flatMap(({ relatedReferences }) =>
      relatedReferences?.filter(({ label }) => label === 'Continuação') ?? []);
    const complete = withText === readings.length && continuations.every(({ text }) => text?.paragraphs?.length);
    const hasText = withText > 0 || continuations.some(({ text }) => text?.paragraphs?.length);
    const completeness: ResolvedForm['completeness'] = complete ? 'completa' : hasText ? 'parcial' : 'referencias';
    return { ...form, readings, completeness };
  });
  return { ...day, forms };
}

// Consulta offline do pacote embutido. Nunca devolve o dia mais próximo.
export function queryDay(catalog: Catalog, date: string, { allowFictional = false } = {}): DayQuery {
  if (!catalog.coverage || (catalog.fictional && !allowFictional)) return { status: 'sem_pacote' };
  if (date < catalog.coverage.from || date > catalog.coverage.to) {
    return { status: 'fora_da_cobertura', coverage: catalog.coverage };
  }
  const day = catalog.days.find((candidate) => candidate.date === date);
  if (!day) return catalog.partialCoverage
    ? { status: 'sem_referencias' }
    : { status: 'fora_da_cobertura', coverage: catalog.coverage };
  try {
    const resolved = resolveDay(day, catalog.sources);
    if (resolved.forms.length) return { status: 'dia', day: resolved };
  } catch {
    // Acervo alterado à mão fora do importador: trata como ausente, sem derrubar a tela.
  }
  return { status: 'sem_pacote' };
}
