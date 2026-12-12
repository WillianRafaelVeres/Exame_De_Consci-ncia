import { liturgicalColors, readingKinds, resolveDay, verseKey } from '../../src/liturgy/catalog.ts';

const oneDay = 24 * 60 * 60 * 1000;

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

function text(value, label) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(label + ' está vazio ou inválido.');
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
  const { from, to } = object(value, label);
  const start = civilDate(from, label + ' (início)');
  const end = civilDate(to, label + ' (fim)');
  if (end < start) throw new Error(label + ' tem início após o fim.');
  return { start, end };
}

function validateForm(value, date, ids, names) {
  const form = object(value, date + ' · formulário');
  text(form.id, date + ' · identificador do formulário');
  const label = date + ' · ' + form.id;
  text(form.name, label + ' · nome do formulário');
  text(form.referenceSource, label + ' · fonte das referências');
  if (ids.has(form.id) || names.has(form.name.trim())) throw new Error(label + ' · formulário duplicado.');
  ids.add(form.id);
  names.add(form.name.trim());

  const readings = nonEmptyList(form.readings, label + ' · leituras');
  const kinds = readings.map((value, index) => {
    const readingLabel = label + ' · leitura ' + (index + 1);
    const reading = object(value, readingLabel);
    if (!readingKinds.includes(reading.kind)) throw new Error(readingLabel + ' · tipo inválido.');
    text(reading.title, readingLabel + ' · título');
    text(reading.reference, readingLabel + ' · referência');
    for (const parts of nonEmptyList(reading.paragraphs, readingLabel + ' · parágrafos')) {
      for (const part of nonEmptyList(parts, readingLabel + ' · recortes')) {
        text(part, readingLabel + ' · recorte');
      }
    }
    return reading.kind;
  });

  const gospel = kinds.indexOf('gospel');
  if (kinds[0] !== 'reading' || !kinds.includes('psalm') || gospel !== kinds.length - 1) {
    throw new Error(label + ' · sequência incompleta (leitura, salmo e Evangelho final).');
  }
}

export function validateCatalog(value, requiredCoverage = null) {
  const catalog = object(value, 'Acervo');
  const verses = object(catalog.verses, 'Versículos');
  for (const [key, body] of Object.entries(verses)) {
    if (!verseKey.test(key)) throw new Error('Identificador de versículo inválido: ' + key);
    text(body, 'Versículo ' + key);
  }
  const days = list(catalog.days, 'Dias');
  const requested = requiredCoverage && interval(requiredCoverage, 'Cobertura exigida');
  if (catalog.coverage === null) {
    if (days.length) throw new Error('Acervo com dias precisa declarar a cobertura.');
    if (requested) throw new Error('O acervo não tem cobertura para o intervalo exigido.');
    return { coverage: null, days: 0, forms: 0, readings: 0 };
  }

  const coverage = interval(catalog.coverage, 'Cobertura declarada');
  if (requested && (requested.start < coverage.start || requested.end > coverage.end)) {
    throw new Error('A cobertura declarada não inclui todo o intervalo exigido.');
  }
  text(catalog.edition, 'Edição');
  text(catalog.editionCredit, 'Crédito da edição');
  text(catalog.calendarCredit, 'Crédito do calendário');

  const dates = new Set();
  let forms = 0;
  let readings = 0;
  for (const candidate of days) {
    const day = object(candidate, 'Dia');
    const time = civilDate(day.date, 'Dia do acervo');
    if (time < coverage.start || time > coverage.end) throw new Error(day.date + ' está fora da cobertura declarada.');
    if (dates.has(time)) throw new Error(day.date + ' é uma data duplicada.');
    dates.add(time);

    text(day.title, day.date + ' · celebração');
    text(day.rank, day.date + ' · grau');
    text(day.season, day.date + ' · tempo');
    if (!liturgicalColors.includes(day.color)) throw new Error(day.date + ' · cor litúrgica inválida.');

    const ids = new Set();
    const names = new Set();
    for (const form of nonEmptyList(day.forms, day.date + ' · formulários')) {
      validateForm(form, day.date, ids, names);
      forms += 1;
      readings += form.readings.length;
    }
    resolveDay(day, verses);
  }

  for (let date = coverage.start; date <= coverage.end; date += oneDay) {
    if (!dates.has(date)) {
      throw new Error(new Date(date).toISOString().slice(0, 10) + ' está ausente da cobertura declarada.');
    }
  }
  return { coverage: catalog.coverage, days: dates.size, forms, readings };
}
