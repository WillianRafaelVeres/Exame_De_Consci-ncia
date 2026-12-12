import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseReference, passagesMatchReference, resolveDay } from '../../src/liturgy/catalog.ts';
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
  books: { 'Jó': 'Job' },
  chapterEnds: {},
  verses: {},
};

const roles = {
  reading: ['primeira_leitura', 'segunda_leitura', 'vigilia_leitura', 'epistola'],
  psalm: ['salmo', 'vigilia_salmo', 'salmo_aleluia'],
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
assert.ok(first && second && options.length === 6 &&
  options[0] === '--expansion' && options[2] === '--epub' && options[4] === '--review' &&
  options[1] && options[3] && options[5],
  'Uso: node tools/liturgy/import-figueiredo.mjs LOTE_13_14 LOTE_SEGUINTE --expansion ARQUIVO --epub FARINHA --review REVISAO [--write]');
const [, expansionPath, , epubPath, , reviewPath] = options;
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
const expansion = readLot(expansionPath);
assert.equal(new Set(expansion.map(({ data }) => data)).size, expansion.length);
assert.ok(expansion.every(({ data }) => !previousDates.has(data)), 'Data duplicada nos lotes originais.');

// Abreviações do lecionário e identificadores de livros do EPUB Scriptura.
const sourceBookCodes = new Map([
  'Gn:gn Ex:ex Lv:lv Nm:nm Dt:dt Js:jos Jz:jdc Rt:rt 1Sm:1rg 2Sm:2rg 1Rs:3rg 2Rs:4rg 1Cr:1par',
  '2Cr:2par Esd:esr Ne:neh Tb:tob Jt:jdt Est:est 1Mc:1mcc 2Mc:2mcc Jó:job Sl:ps Pr:pr Ecl:ecl Ct:ct',
  'Sb:sap Eclo:sir Is:is Jr:jr Lm:lam Br:bar Ez:ez Dn:dn Os:os Jl:joel Am:am Ab:abd Jn:jon Mq:mch',
  'Na:nah Hab:hab Sf:soph Ag:agg Zc:zach Ml:mal Mt:mt Mc:mc Lc:lc Jo:jo At:act Rm:rom 1Cor:1cor',
  '2Cor:2cor Gl:gal Ef:eph Fl:phlp Cl:col 1Ts:1thes 2Ts:2thes 1Tm:1tim 2Tm:2tim Tt:tit Fm:phlm',
  'Hb:hbr Tg:jac 1Pd:1ptr 2Pd:2ptr 1Jo:1jo 2Jo:2jo 3Jo:3jo Jd:jud Ap:apc',
].join(' ').split(' ').map((entry) => entry.split(':')));
const rawVerseKey = (code, chapter, verse) => [code, chapter, verse].join('.');
const normalize = (value) => typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
const reviewIssues = new Set();
for (const { codigo, capitulo, versiculo, bloqueia, classe } of read(reviewPath)) {
  assert.ok(typeof bloqueia === 'boolean' && codigo && Number.isInteger(capitulo) && Number.isInteger(versiculo),
    'Entrada inválida no mapa de revisão.');
  if (bloqueia || classe === 'sobra') reviewIssues.add(rawVerseKey(codigo, capitulo, versiculo));
}
assert.ok(reviewIssues.size > 0, 'Mapa de revisão vazio ou sem achados bloqueantes.');

const chapters = new Set();
for (const { leituras } of [...incoming, ...expansion]) {
  for (const { codigo_epub, referencia_olm, versiculos } of leituras) {
    if (sourceBookCodes.get(parseReference(referencia_olm)?.book) !== codigo_epub) continue;
    for (const { capitulo } of versiculos) chapters.add(codigo_epub + '.' + capitulo);
  }
}
const verifier = fileURLToPath(new URL('./read-figueiredo-epub.py', import.meta.url));
const verified = spawnSync('python', ['-I', verifier, epubPath], {
  input: JSON.stringify([...chapters]), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
});
assert.equal(verified.status, 0, verified.error?.message || verified.stderr || 'Falha ao conferir o EPUB.');
const { sha256, chapters: verifiedChapters } = JSON.parse(verified.stdout);

// Regera só esta edição, conservando o catálogo de referências e qualquer outra edição.
for (const day of catalog.days) {
  for (const form of day.forms) {
    for (const reading of form.readings) {
      if (reading.sourceId !== sourceId) continue;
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
  if ((fromExpansion && item.status !== 'completo') || item.texto_corrompido_na_fonte?.length) {
    return omit('texto marcado para revisão no lote');
  }
  const parsed = parseReference(reference);
  const matches = parsed ? form.readings.filter((reading) =>
    roles[reading.kind]?.includes(item.papel) &&
    JSON.stringify(parseReference(reading.reference)) === JSON.stringify(parsed)) : [];
  if (matches.length !== 1) return omit('referência ou formulário diferente do catálogo conferido');
  const match = matches[0];
  if (match.paragraphs) return omit('leitura já preenchida');
  if (item.numeracao_a_conferir?.length || item.mapeamento_para_vulgata?.length) {
    return omit('numeração diferente sem correspondência comprovada no modelo do leitor');
  }
  if (item.referencia_com_corte_de_versiculo || parsed.ranges.some(({ start, end }) => start.parts || end.parts)) {
    return omit('recorte parcial; o lote contém apenas versículos inteiros');
  }

  const absent = fromExpansion ? item.versiculos_pendentes : item.versiculos_ausentes;
  const psalm = fromExpansion ? item.salmo?.vulgata_figueiredo : item.mapeamento_salmo?.salmo_vulgata_figueiredo;
  const lectionaryPsalm = fromExpansion ? item.salmo?.lecionario : item.mapeamento_salmo?.salmo_hebraico_lecionario;
  if (!Array.isArray(absent) || absent.length || !item.versiculos.length ||
      (!fromExpansion && item.versiculos.length !== item.total_versiculos) ||
      (match.psalm && psalm !== match.psalm.vulgate) ||
      (parsed.psalmNumbers?.length === 2 && match.psalm?.hebrew !== lectionaryPsalm)) {
    return omit('versículo faltante ou numeração divergente');
  }

  const code = item.codigo_epub;
  if (sourceBookCodes.get(parsed.book) !== code) return omit('livro diferente do identificado no EPUB');
  const reviewedIssue = item.versiculos.find(({ capitulo, versiculo }) =>
    reviewIssues.has(rawVerseKey(code, capitulo, versiculo)));
  if (reviewedIssue) {
    return omit(rawVerseKey(code, reviewedIssue.capitulo, reviewedIssue.versiculo) + ' · problema no mapa de revisão');
  }
  const book = source.books[parsed.book] ?? parsed.book;

  const verses = item.versiculos.map(({ capitulo, versiculo, texto }) => [
    book + '.' + capitulo + '.' + versiculo, normalize(texto),
  ]);
  if (item.versiculos.some(({ capitulo, versiculo }, index) =>
    verses[index][1] !== verifiedChapters[code + '.' + capitulo]?.[versiculo])) {
    return omit('texto diferente do versículo no EPUB sem notas');
  }
  const issue = verses.find(([id]) => knownIssues.has(id));
  if (issue) return omit(issue[0] + ' · ' + knownIssues.get(issue[0]));
  const suspicious = verses.some(([, text]) => !text ||
    /[<>�\[\]{}|_*\\/=+]|&#?[a-z0-9]+;|\([^)]*\d|^Salmo\b/i.test(text) ||
    (text.match(/\(/g)?.length ?? 0) !== (text.match(/\)/g)?.length ?? 0));
  if (suspicious) return omit('ruído material ou sobra editorial no EPUB');

  const chapterEnds = {};
  for (const { start, end } of parsed.ranges) {
    for (let number = start.chapter; number < end.chapter; number += 1) {
      const chapter = verifiedChapters[code + '.' + number];
      const numbers = Object.keys(chapter ?? {}).map(Number);
      if (!numbers.length || numbers.some((verse, index) => verse !== index + 1)) {
        return omit('fim do capítulo não confirmado no EPUB');
      }
      chapterEnds[book + '.' + number] = numbers.at(-1);
    }
  }
  const passages = verses.map(([id]) => id);
  const candidate = { ...match, sourceId, paragraphs: [passages] };
  if (!passagesMatchReference(candidate, parsed, { ...source, chapterEnds }, match.psalm?.vulgate)) {
    return omit('versículos não correspondem exatamente à referência');
  }
  for (const [id, text] of verses) {
    if (Object.hasOwn(source.verses, id)) assert.equal(source.verses[id], text, 'Versículo divergente entre lotes: ' + id);
    source.verses[id] = text;
  }
  Object.assign(source.chapterEnds, chapterEnds);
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
    promote(data, day.forms[0], item, true);
  }
}

catalog.sources = [...catalog.sources.filter(({ id }) => id !== sourceId), source];
const summary = validateForBundle(catalog);
assert.ok(summary.withText > 0);
const covered = { integrais: [], parciais: [], soReferencias: [] };
for (const day of catalog.days) {
  const { forms } = resolveDay(day, catalog.sources);
  if (forms.every(({ completeness }) => completeness === 'completa')) covered.integrais.push(day.date);
  else if (forms.some(({ completeness }) => completeness !== 'referencias')) covered.parciais.push(day.date);
  else covered.soReferencias.push(day.date);
}
console.log(JSON.stringify({ ...summary, sha256, covered, verses: Object.keys(source.verses).length, addedByExpansion, withheld }, null, 2));
if (write) {
  const { days, ...envelope } = catalog;
  const header = JSON.stringify(envelope, null, 2).replace(/\n\}$/, ',');
  writeFileSync(file, header + '\n  "days": [\n' + days.map((day) => '    ' + JSON.stringify(day)).join(',\n') + '\n  ]\n}\n');
}
