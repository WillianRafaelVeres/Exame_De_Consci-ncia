import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseReference, passagesMatchReference } from '../../src/liturgy/catalog.ts';
import { validateForBundle } from './validate.mjs';

const sourceId = 'figueiredo-scriptura-1950';
const legal = 'https://scriptura.fsspx.org/pt/aviso-legal';
const source = {
  id: sourceId,
  edition: 'Pe. Antônio Pereira de Figueiredo · Editôra das Américas, 1950',
  credit: 'Texto bíblico da Vulgata em tradução de Pe. Antônio Pereira de Figueiredo, Editôra das Américas, 1950, com ortografia atualizada. Digitalização do Scriptura (scriptura.fsspx.org), EPUB farinha v1.18. Tradução histórica distinta da edição oficial da CNBB.',
  psalmNumbering: 'vulgate',
  license: { status: 'dominio_publico', evidence: 'Reutilização do texto via EPUB com crédito ao Scriptura e à edição de origem. ' + legal, checkedOn: '2026-12-12' },
  approval: { by: 'Rafael (integração deste lote)', on: '2026-12-12' },
  verses: {},
};

const roles = {
  reading: ['primeira_leitura', 'segunda_leitura', 'vigilia_leitura'],
  psalm: ['salmo', 'vigilia_salmo'],
  gospel: ['evangelho'],
};
const knownIssues = new Map([
  ['Is.61.10', 'ruído de transcrição'],
  ['Lc.1.48', 'ruído de transcrição'],
  ['Jo.1.22', 'ruído de transcrição'],
  ['Jo.1.27', 'ruído de transcrição'],
  ['Lc.1.26', 'pontuação na fonte ainda em revisão'],
  ['Lc.1.36', 'pontuação na fonte ainda em revisão'],
  ['Sl.104.1', 'referência editorial entremeada'],
  ['Sl.104.9', 'fim do versículo possivelmente truncado'],
  ['Sl.71.10', 'sobra editorial no fim do versículo'],
  ['1Jo.5.7', 'texto da Vulgata não corresponde ao recorte litúrgico'],
  ['1Jo.5.8', 'texto da Vulgata não corresponde ao recorte litúrgico'],
]);

const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const [first, second, ...options] = process.argv.slice(2);
const write = options.at(-1) === '--write';
if (write) options.pop();
assert.ok(first && second && (options.length === 0 || (options.length === 2 && options[0] === '--expansion' && options[1])),
  'Uso: node tools/liturgy/import-figueiredo.mjs LOTE_13_14 LOTE_SEGUINTE [--expansion ARQUIVO] [--write]');
const file = new URL('../../src/liturgy/data.json', import.meta.url);
const catalog = read(file);

function readLot(path) {
  const lot = read(path);
  const edition = lot.edicao_e_credito;
  assert.ok(edition.edicao_base.includes('1950') && edition.fonte_digital.includes('farinha.epub v1.18') &&
    edition.licenca_reuso.includes(legal), 'Edição ou proveniência diferente do lote auditado.');
  return lot.dias;
}

const incoming = [first, second].flatMap(readLot);
const previousDates = new Set(incoming.map(({ data }) => data));
assert.equal(previousDates.size, 8);
const expansion = options.length ? readLot(options[1]) : [];
assert.equal(new Set(expansion.map(({ data }) => data)).size, expansion.length);
assert.ok(expansion.every(({ data }) => !previousDates.has(data)), 'Data duplicada nos lotes originais.');

const rawVerseKey = (code, { capitulo, versiculo }) => [code, capitulo, versiculo].join('.');
const originalText = new Map();
const sourceBookCodes = new Map();
for (const { leituras } of incoming) {
  for (const { codigo_epub, referencia_olm, versiculos } of leituras) {
    const book = parseReference(referencia_olm)?.book;
    assert.ok(book);
    if (sourceBookCodes.has(book)) assert.equal(sourceBookCodes.get(book), codigo_epub);
    sourceBookCodes.set(book, codigo_epub);
    for (const verse of versiculos) {
      const key = rawVerseKey(codigo_epub, verse);
      if (originalText.has(key)) assert.equal(originalText.get(key), verse.texto, 'Texto de origem divergente: ' + key);
      originalText.set(key, verse.texto);
    }
  }
}

// Regera só esta edição, conservando o catálogo de referências e qualquer outra edição.
for (const day of catalog.days) {
  for (const form of day.forms) {
    for (const reading of form.readings) {
      if (reading.sourceId !== sourceId) continue;
      assert.ok(expansion.length || previousDates.has(day.date), 'Informe também o arquivo de ampliação já integrado.');
      delete reading.sourceId;
      delete reading.paragraphs;
      delete reading.cuts;
      delete reading.numbering;
    }
  }
}

const withheld = [];
const addedByExpansion = [];
function promote(data, form, item, fromExpansion) {
  const reference = item.referencia_olm;
  const omit = (reason) => withheld.push({ data, reference, reason, lote: fromExpansion ? 'ampliação' : 'original' });
  const parsed = parseReference(reference);
  const matches = parsed ? form.readings.filter((reading) =>
    roles[reading.kind]?.includes(item.papel) &&
    JSON.stringify(parseReference(reading.reference)) === JSON.stringify(parsed)) : [];
  if (matches.length !== 1) return omit('referência ou formulário diferente do catálogo conferido');
  const match = matches[0];
  if (match.paragraphs) return omit('leitura já preenchida');
  if (item.numeracao_a_conferir?.length) return omit('numeração do versículo em revisão');
  if (item.referencia_com_corte_de_versiculo || parsed.ranges.some(({ start, end }) => start.parts || end.parts)) {
    return omit('recorte parcial; o lote contém apenas versículos inteiros');
  }

  const absent = fromExpansion ? item.versiculos_pendentes : item.versiculos_ausentes;
  const psalm = fromExpansion ? item.salmo?.vulgata_figueiredo : item.mapeamento_salmo?.salmo_vulgata_figueiredo;
  if (!Array.isArray(absent) || absent.length || !item.versiculos.length ||
      (!fromExpansion && item.versiculos.length !== item.total_versiculos) ||
      (match.psalm && psalm !== match.psalm.vulgate)) return omit('versículo faltante ou numeração divergente');

  if (fromExpansion && (sourceBookCodes.get(parsed.book) !== item.codigo_epub ||
      !item.versiculos.every((verse) => originalText.get(rawVerseKey(item.codigo_epub, verse)) === verse.texto))) {
    return omit('texto divergente dos dois lotes autorizados');
  }

  const verses = item.versiculos.map(({ capitulo, versiculo, texto }) => [
    parsed.book + '.' + capitulo + '.' + versiculo, typeof texto === 'string' ? texto.trim() : '',
  ]);
  const issue = verses.find(([id]) => knownIssues.has(id));
  if (issue) return omit(issue[0] + ' · ' + knownIssues.get(issue[0]));
  const suspicious = verses.some(([, text]) => !text ||
    /[<>�\[\]]|&#?[a-z0-9]+;|\([^)]*\d\s*,|\b(?:man-to|pôs to)\b|^Salmo\b/i.test(text) ||
    /\.\s+[a-zà-ú]/.test(text));
  if (item.ruido_na_fonte?.length || suspicious) return omit('ruído de OCR ou elemento editorial a conferir');
  const passages = verses.map(([id]) => id);
  const candidate = { ...match, sourceId, paragraphs: [passages] };
  if (!passagesMatchReference(candidate, parsed, source, match.psalm?.vulgate)) {
    return omit('versículos não correspondem exatamente à referência');
  }
  for (const [id, text] of verses) {
    if (Object.hasOwn(source.verses, id)) assert.equal(source.verses[id], text, 'Versículo divergente entre lotes: ' + id);
    source.verses[id] = text;
  }
  Object.assign(match, candidate);
  if (fromExpansion) addedByExpansion.push({ data, reference, verses: verses.length });
}

for (const { data, leituras } of incoming) {
  const day = catalog.days.find(({ date }) => date === data);
  assert.ok(day && day.forms.length === 1, 'Formulário da data não identificado: ' + data);
  for (const item of leituras) promote(data, day.forms[0], item, false);
}
for (const { data, leituras } of expansion) {
  const day = catalog.days.find(({ date }) => date === data);
  assert.ok(day && day.forms.length === 1, 'Formulário da ampliação não identificado: ' + data);
  for (const item of leituras) {
    if (item.status === 'completo') promote(data, day.forms[0], item, true);
  }
}

catalog.sources = [...catalog.sources.filter(({ id }) => id !== sourceId), source];
const summary = validateForBundle(catalog);
assert.ok(summary.withText > 0);
console.log(JSON.stringify({ ...summary, verses: Object.keys(source.verses).length, addedByExpansion, withheld }, null, 2));
if (write) {
  const { days, ...envelope } = catalog;
  const header = JSON.stringify(envelope, null, 2).replace(/\n\}$/, ',');
  writeFileSync(file, header + '\n  "days": [\n' + days.map((day) => '    ' + JSON.stringify(day)).join(',\n') + '\n  ]\n}\n');
}
