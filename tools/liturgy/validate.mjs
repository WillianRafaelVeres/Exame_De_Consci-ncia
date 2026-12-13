import {
  hebrewPsalms, licenseStatuses, liturgicalColors, parseReference, passagesMatchReference, parseCombinedPsalm, combinedPsalmMatches, equivalentReferenceNotation,
  readingKinds, resolveDay, resolveParagraphs, sourceCanBeShown, verseKey,
} from '../../src/liturgy/catalog.ts';
import { isHistoricalProof } from './historical-edition.mjs';

const oneDay = 24 * 60 * 60 * 1000;
const reviews = ['conferido', 'pendente'];

function object(value, label) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(label + ' deve ser um objeto.');
  }
  return value;
}

function list(value, label) {
  if (!Array.isArray(value)) throw new Error(label + ' deve ser uma lista.');
  return value;
}

function nonEmptyList(value, label) {
  const values = list(value, label);
  if (!values.length) throw new Error(label + ' está vazio.');
  return values;
}

// Os limites impedem que um campo de identificação carregue texto bíblico sem licença.
function text(value, label, max = 120) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(label + ' está vazio ou inválido.');
  if (value.length > max) throw new Error(label + ' passa de ' + max + ' caracteres.');
}

// Campo desconhecido é recusado: ele iria para dentro do app sem conferência nenhuma.
function only(value, keys, label) {
  const unknown = Object.keys(value).find((key) => !keys.includes(key));
  if (unknown) throw new Error(label + ' · campo não reconhecido: ' + unknown);
}

function civilDate(value, label) {
  const time = typeof value === 'string' && /^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/.test(value)
    ? Date.parse(value + 'T00:00:00Z') : NaN;
  if (!Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== value) {
    throw new Error(label + ' deve ser uma data válida em AAAA-MM-DD.');
  }
  return time;
}

function interval(value, label) {
  only(object(value, label), ['from', 'to'], label);
  const { from, to } = value;
  const start = civilDate(from, label + ' (início)');
  const end = civilDate(to, label + ' (fim)');
  if (end < start) throw new Error(label + ' tem início após o fim.');
  return { start, end };
}

function validateSource(value, ids) {
  const source = object(value, 'Fonte de texto');
  text(source.id, 'Identificador da fonte');
  const label = 'Fonte ' + source.id;
  if (ids.has(source.id)) throw new Error(label + ' · identificador repetido.');
  ids.set(source.id, source);
  only(source, ['id', 'edition', 'credit', 'psalmNumbering', 'books', 'chapterEnds', 'license', 'approval', 'verses', 'verseEvidence'], label);
  text(source.edition, label + ' · edição', 200);
  text(source.credit, label + ' · crédito da edição', 300);
  for (const [book, code] of Object.entries(object(source.books ?? {}, label + ' · livros'))) {
    if (!/^(?:[1-4])?[A-Za-z]{1,8}$/.test(code) || book.length > 10) throw new Error(label + ' · código de livro inválido: ' + book);
  }
  for (const [chapter, last] of Object.entries(object(source.chapterEnds ?? {}, label + ' · fins de capítulo'))) {
    if (!/^(?:[1-4])?[A-Za-z]{1,8}\.[1-9][0-9]{0,2}$/.test(chapter) || !Number.isInteger(last) || last < 1 || last > 200) {
      throw new Error(label + ' · fim de capítulo inválido: ' + chapter);
    }
  }
  if (!['vulgate', 'hebrew'].includes(source.psalmNumbering)) {
    throw new Error(label + ' · numeração dos salmos deve ser vulgate ou hebrew.');
  }
  const license = object(source.license, label + ' · licença');
  only(license, ['status', 'evidence', 'checkedOn'], label + ' · licença');
  if (!licenseStatuses.includes(license.status)) throw new Error(label + ' · situação da licença inválida.');
  if (license.status !== 'pendente' || license.evidence !== undefined) {
    text(license.evidence, label + ' · evidência da licença', 500);
  }
  if (license.status !== 'pendente') {
    civilDate(license.checkedOn, label + ' · data da conferência da licença');
  }
  if (source.approval !== null) {
    const approval = object(source.approval, label + ' · aprovação (ou null)');
    only(approval, ['by', 'on'], label + ' · aprovação');
    text(approval.by, label + ' · quem aprovou');
    civilDate(approval.on, label + ' · data da aprovação');
  }
  for (const [key, body] of Object.entries(object(source.verses, label + ' · versículos'))) {
    if (!verseKey.test(key)) throw new Error(label + ' · identificador de versículo inválido: ' + key);
    text(body, label + ' · versículo ' + key, 1000);
    if (body.includes('�') || /<\/?[a-z][^>]*>|&#?[a-z0-9]+;/i.test(body)) {
      throw new Error(label + ' · versículo ' + key + ' tem caractere corrompido ou sobra de marcação.');
    }
  }
  for (const [key, proof] of Object.entries(object(source.verseEvidence ?? {}, label + ' · provas por versículo'))) {
    if (!Object.hasOwn(source.verses, key)) throw new Error(label + ' · prova de versículo ausente: ' + key);
    only(object(proof, label), ['edition', 'credit', 'reference'], label);
    text(proof.edition, label + ' · edição do versículo', 200);
    text(proof.credit, label + ' · crédito do versículo', 300);
    text(proof.reference, label + ' · página de origem', 300);
    if (!/^https:\/\/archive\.org\/details\/[^/]+\/page\/n\d+$/.test(proof.reference) &&
        !isHistoricalProof(key, proof)) {
      throw new Error(label + ' · imagem da edição de origem inválida: ' + key);
    }
  }
}

function validatePsalm(reading, parsed, label) {
  const isPsalm = parsed?.psalmNumbers ?? null;
  if (reading.canticle !== undefined && typeof reading.canticle !== 'boolean') {
    throw new Error(label + ' · canticle deve ser verdadeiro ou falso.');
  }
  if (reading.kind === 'psalm' && !isPsalm && reading.canticle !== true) {
    throw new Error(label + ' · salmo sem "Sl" precisa declarar canticle.');
  }
  if (!isPsalm) {
    if (reading.psalm !== undefined) throw new Error(label + ' · numeração de salmo em referência que não é salmo.');
    return;
  }
  only(object(reading.psalm, label + ' · numeração dupla do salmo'), ['vulgate', 'hebrew'], label + ' · numeração do salmo');
  const { vulgate, hebrew } = reading.psalm;
  if (!hebrewPsalms(vulgate).includes(hebrew)) {
    throw new Error(label + ' · numeração incompatível: ' + vulgate + ' (' + hebrew + ').');
  }
  if (!isPsalm.every((number) => number === vulgate || number === hebrew)) {
    throw new Error(label + ' · a referência não usa os números declarados do salmo.');
  }
}

function validateReference(item, label) {
  text(item.reference, label + ' · referência', 90);
  if (item.referenceSource !== undefined) text(item.referenceSource, label + ' · fonte da referência', 300);
  if (item.referenceStatus === 'a_conferir') {
    const notation = item.reference.replace(/\s+e\s+|;\s*Sl\s*/g, ';');
    if (!/^(?:[1-3] ?)?[A-ZÀ-Ú][A-Za-zÀ-ú]{0,7} ?\d[\d.,();–-]*(?:[a-z]{1,4}[\d.,();–-]+)*[a-z]{0,4}$/u.test(notation) ||
        item.sourceId !== undefined || item.paragraphs !== undefined) {
      throw new Error(label + ' · referência em revisão precisa ser uma citação sem texto.');
    }
    return;
  }
  if (item.referenceStatus !== undefined) throw new Error(label + ' · status de referência inválido.');
  const combined = item.kind === 'psalm' && parseCombinedPsalm(item.reference);
  if (combined) {
    if (item.psalm || item.canticle || item.numbering) throw new Error(label + ' · numeração composta deve separar os dois salmos.');
    return { book: 'Sl', combined };
  }
  if (item.normalizedReference !== undefined && !equivalentReferenceNotation(item.reference, item.normalizedReference)) {
    throw new Error(label + ' · normalização alterou a referência publicada.');
  }
  const parsed = parseReference(item.normalizedReference ?? item.reference);
  if (!parsed) throw new Error(label + ' · referência não reconhecida: ' + item.reference);
  validatePsalm(item, parsed, label);
  return parsed;
}

function isResponseReference(value) {
  if (typeof value !== 'string' || value.length > 90) return false;
  if (parseReference(value)) return true;
  if (!/^R\.?\s/i.test(value)) return false;
  const verse = value.replace(/^R\.?\s+(?:cf\.\s*)?/i, '');
  return Boolean(parseReference(verse)) || verse === 'Aleluia' ||
    /^\d{1,3}\[\d{1,3}\],\s*\d{1,3}[a-d]{0,4}$/i.test(verse) ||
    /^\d{1,3}[a-d]{0,4}(?:(?:\.|\s+(?:e|ou)\s+)\d{1,3}[a-d]{0,4})*$/i.test(verse);
}

function validateReading(value, label, sources) {
  const reading = object(value, label);
  only(reading, ['kind', 'title', 'reference', 'referenceSource', 'normalizedReference', 'referenceStatus', 'response', 'sourceId', 'paragraphs', 'psalm', 'canticle', 'cuts', 'numbering', 'relatedReferences'], label);
  if (!readingKinds.includes(reading.kind)) throw new Error(label + ' · tipo inválido.');
  text(reading.title, label + ' · título', 60);
  const parsed = validateReference(reading, label);
  if (reading.response !== undefined && !isResponseReference(reading.response)) {
    throw new Error(label + ' · a resposta deve ser uma referência, não um texto.');
  }
  if (reading.relatedReferences !== undefined) {
    const seen = new Set([reading.reference]);
    for (const item of nonEmptyList(reading.relatedReferences, label + ' · referências relacionadas')) {
      only(object(item, label), ['label', 'reference', 'referenceSource', 'referenceStatus', 'psalm', 'canticle', 'sourceId', 'paragraphs', 'cuts', 'condition', 'numbering'], label);
      if (!['Forma breve', 'Alternativa', 'Continuação'].includes(item.label) || seen.has(item.reference)) {
        throw new Error(label + ' · referência relacionada duplicada ou tipo inválido.');
      }
      seen.add(item.reference);
      const { label: title, condition, ...option } = item;
      if (condition !== undefined) text(condition, label + ' · rubrica da variante', 100);
      validateReading({ ...option, kind: reading.kind, title }, label + ' · referência relacionada', sources);
    }
  }

  if (reading.paragraphs === undefined && reading.sourceId === undefined) {
    if (reading.cuts !== undefined || reading.numbering !== undefined) {
      throw new Error(label + ' · cortes e numeração só existem em leituras com texto.');
    }
    return reading.kind;
  }
  const source = sources.get(reading.sourceId);
  if (!source) throw new Error(label + ' · fonte do texto inexistente.');
  const passages = [];
  for (const parts of nonEmptyList(reading.paragraphs, label + ' · parágrafos')) {
    for (const part of nonEmptyList(parts, label + ' · recortes')) {
      text(part, label + ' · recorte');
      passages.push(part);
    }
  }
  resolveParagraphs(reading, source.verses);

  const cuts = list(reading.cuts ?? [], label + ' · cortes');
  for (const cut of cuts) {
    only(object(cut, label + ' · corte'), ['passage', 'status'], label + ' · corte');
    if (!reviews.includes(cut.status)) throw new Error(label + ' · situação do corte inválida.');
    if (!passages.includes(cut.passage)) throw new Error(label + ' · corte sem recorte: ' + cut.passage);
  }
  if (new Set(cuts.map(({ passage }) => passage)).size !== cuts.length) throw new Error(label + ' · corte repetido.');
  for (const passage of passages) {
    if (/[a-z]$/.test(passage) && !cuts.some((cut) => cut.passage === passage)) {
      throw new Error(label + ' · fragmento sem corte declarado: ' + passage);
    }
  }

  if (reading.numbering !== undefined) {
    const numbering = object(reading.numbering, label + ' · numeração da edição');
    only(numbering, ['note', 'status', 'reference'], label + ' · numeração');
    text(numbering.note, label + ' · explicação da numeração', 300);
    if (!reviews.includes(numbering.status)) throw new Error(label + ' · situação da numeração inválida.');
    if (numbering.reference !== undefined) {
      const mapped = parseReference(numbering.reference);
      const samePsalm = JSON.stringify(mapped?.psalmNumbers) === JSON.stringify(parsed.psalmNumbers);
      const chapter = mapped?.psalmNumbers ? reading.psalm[source.psalmNumbering] : undefined;
      if (!mapped || mapped.book !== parsed.book || !samePsalm ||
          !passagesMatchReference(reading, mapped, source, chapter)) {
        throw new Error(label + ' · os recortes não correspondem à numeração documentada.');
      }
    }
  } else {
    const chapter = parsed.psalmNumbers ? reading.psalm[source.psalmNumbering] : undefined;
    const matches = parsed.combined ? combinedPsalmMatches(reading, parsed.combined, source)
      : passagesMatchReference(reading, parsed, source, chapter);
    if (!matches) {
      throw new Error(label + ' · os recortes não correspondem à referência (livro, versículos ou fim de capítulo).');
    }
  }
  const book = source.books?.[parsed.book] ?? parsed.book;
  if (passages.some((passage) => passage.split('.')[0] !== book)) {
    throw new Error(label + ' · os recortes não são do livro da referência (' + book + ').');
  }
  return reading.kind;
}

function validateForm(value, date, ids, names, sources) {
  const form = object(value, date + ' · formulário');
  text(form.id, date + ' · identificador do formulário');
  const label = date + ' · ' + form.id;
  only(form, ['id', 'name', 'referenceSource', 'readings'], label);
  text(form.name, label + ' · nome do formulário');
  text(form.referenceSource, label + ' · fonte das referências', 300);
  if (ids.has(form.id) || names.has(form.name.trim())) throw new Error(label + ' · formulário duplicado.');
  ids.add(form.id);
  names.add(form.name.trim());

  const readings = nonEmptyList(form.readings, label + ' · leituras');
  const kinds = readings.map((reading, index) => {
    const readingLabel = label + ' · ' + (reading?.reference || 'leitura ' + (index + 1));
    try {
      return validateReading(reading, readingLabel, sources);
    } catch (error) {
      if (error.message.startsWith(readingLabel)) throw error;
      throw new Error(readingLabel + ' · ' + error.message);
    }
  });

  const gospel = kinds.indexOf('gospel');
  if (kinds[0] !== 'reading' || !kinds.includes('psalm') || gospel !== kinds.length - 1) {
    throw new Error(label + ' · sequência incompleta (leitura, salmo e Evangelho final).');
  }
}

export function validateCatalog(value, requiredCoverage = null) {
  const catalog = object(value, 'Acervo');
  if (catalog.schemaVersion !== 2) throw new Error('Versão de acervo não reconhecida (esperada: 2).');
  only(catalog, ['schemaVersion', 'fictional', 'coverage', 'calendarCredit', 'partialCoverage', 'sources', 'days'], 'Acervo');
  if (catalog.partialCoverage !== undefined && catalog.partialCoverage !== true) {
    throw new Error('O indicador de cobertura parcial deve ser verdadeiro.');
  }
  const sources = new Map();
  for (const source of list(catalog.sources, 'Fontes')) validateSource(source, sources);
  const days = list(catalog.days, 'Dias');
  const requested = requiredCoverage && interval(requiredCoverage, 'Cobertura exigida');
  const empty = { coverage: null, days: 0, forms: 0, readings: 0, withText: 0 };
  if (catalog.coverage === null) {
    if (days.length) throw new Error('Acervo com dias precisa declarar a cobertura.');
    if (requested) throw new Error('O acervo não tem cobertura para o intervalo exigido.');
    return empty;
  }

  const coverage = interval(catalog.coverage, 'Cobertura declarada');
  if (requested && (requested.start < coverage.start || requested.end > coverage.end)) {
    throw new Error('A cobertura declarada não inclui todo o intervalo exigido.');
  }
  text(catalog.calendarCredit, 'Crédito do calendário', 300);

  const dates = new Set();
  let forms = 0;
  let readings = 0;
  let withText = 0;
  for (const candidate of days) {
    const day = object(candidate, 'Dia');
    only(day, ['date', 'title', 'color', 'rank', 'season', 'forms'], 'Dia ' + day.date);
    const time = civilDate(day.date, 'Dia do acervo');
    if (time < coverage.start || time > coverage.end) throw new Error(day.date + ' está fora da cobertura declarada.');
    if (dates.has(time)) throw new Error(day.date + ' é uma data duplicada.');
    dates.add(time);

    text(day.title, day.date + ' · celebração');
    text(day.rank, day.date + ' · grau');
    text(day.season, day.date + ' · tempo');
    if (day.color !== null && !liturgicalColors.includes(day.color)) throw new Error(day.date + ' · cor litúrgica inválida.');

    const ids = new Set();
    const names = new Set();
    for (const form of nonEmptyList(day.forms, day.date + ' · formulários')) {
      validateForm(form, day.date, ids, names, sources);
      forms += 1;
      readings += form.readings.length;
    }
    for (const form of resolveDay(day, catalog.sources).forms) {
      withText += form.readings.filter(({ paragraphs }) => paragraphs).length;
    }
  }

  const requiredDays = catalog.partialCoverage ? requested : coverage;
  if (catalog.partialCoverage && !dates.size) throw new Error('Acervo parcial precisa de pelo menos um dia.');
  if (requiredDays) {
    for (let date = requiredDays.start; date <= requiredDays.end; date += oneDay) {
      if (!dates.has(date)) {
        throw new Error(new Date(date).toISOString().slice(0, 10) + ' está ausente da cobertura declarada.');
      }
    }
  }
  return { coverage: catalog.coverage, days: dates.size, forms, readings, withText };
}

// Regras a mais para o que vai dentro do app: nada fictício e nenhum texto sem licença e aprovação.
export function validateForBundle(value, requiredCoverage = null) {
  const summary = validateCatalog(value, requiredCoverage);
  if (value.fictional) throw new Error('Acervo fictício não pode entrar no app.');
  for (const source of value.sources) {
    if (Object.keys(source.verses).length && !sourceCanBeShown(source)) {
      throw new Error('Fonte ' + source.id + ' · texto sem licença comprovada e aprovação não pode entrar no app.');
    }
  }
  return summary;
}
