import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseReference, passagesMatchReference, resolveDay, sourceCanBeShown } from '../../src/liturgy/catalog.ts';
import { reading, writeCatalog } from './adapt-antigravity-2027.mjs';
import { knownIssue, suspiciousVerse, readFigueiredoChapters, sourceBookCodes } from './figueiredo-epub.mjs';
import { validateForBundle } from './validate.mjs';

const sourceId = 'figueiredo-scriptura-1950';
const cnbb = 'https://liturgiadiaria.edicoescnbb.com.br/';
const legal = 'https://scriptura.fsspx.org/pt/aviso-legal';
const confirmed = new Set(['confirmada_cnbb', 'confirmada_cnbb_e_aelf']);
const roles = {
  primeira_leitura: ['reading', 'Primeira leitura'],
  salmo: ['psalm', 'Salmo responsorial'],
  segunda_leitura: ['reading', 'Segunda leitura'],
  evangelho: ['gospel', 'Evangelho'],
};
const christmas = ['natal-vigilia', 'natal-noite', 'natal-aurora'];
const normalize = (text) => text.replace(/\s+/gu, ' ').trim();
const citationKey = (text) => normalize(text).replace(/[\u2012-\u2015\u2212]/g, '-');
const key = (code, chapter, verse) => [code, chapter, verse].join('.');

function addChristmasForms(days, entries, formsAdded) {
  const day = days.get('2026-12-25');
  for (const id of christmas) {
    const rows = entries.filter(({ date, item }) => date === '2026-12-25' && item.formulario === id && item.forma_nova_no_app)
      .map(({ item }) => item);
    if (!rows.length || day.forms.some((form) => form.id === id)) continue;
    const name = rows[0].formulario_nome;
    assert.ok(rows.every((item) => item.formulario_nome === name), id);
    const readings = Object.entries(roles).map(([role, [kind, title]]) => {
      const principal = rows.filter((item) => item.papel === role && !item.variante);
      assert.equal(principal.length, 1, id + ' · ' + role);
      const [item] = principal;
      assert.ok(confirmed.has(item.conferencia_da_referencia), id + ' · referência sem confirmação brasileira');
      const target = reading(kind, title, item.referencia_olm);
      for (const variant of rows.filter((row) => row.papel === role && row.variante)) {
        assert.equal(variant.variante, 'Forma breve');
        assert.ok(confirmed.has(variant.conferencia_da_referencia) || variant.conferencia_da_referencia === 'somente_aelf');
        const { kind: _kind, title: _title, ...parts } = reading(kind, title, variant.referencia_olm);
        const referenceSource = variant.conferencia_da_referencia === 'somente_aelf'
          ? 'https://api.aelf.org/v1/messes/2026-12-25/romain' : cnbb;
        target.relatedReferences = [...target.relatedReferences ?? [], { label: variant.variante, ...parts, referenceSource }];
      }
      return target;
    });
    day.forms.push({ id, name, referenceSource: cnbb, readings });
    formsAdded.push(id);
  }
}

function knownBlocklist(olderReview, findings, printing) {
  const entries = [...olderReview.filter(({ bloqueia, classe }) => bloqueia || classe === 'sobra'), ...findings, ...printing];
  for (const { codigo, capitulo, versiculo } of entries) {
    assert.ok(codigo && Number.isInteger(capitulo) && Number.isInteger(versiculo), 'Achado sem identificação de versículo.');
  }
  return new Set(entries.map(({ codigo, capitulo, versiculo }) => key(codigo, capitulo, versiculo)));
}

function endsForReference(parsed, book, code, chapters) {
  const result = {};
  for (const { start, end } of parsed.ranges) {
    for (let number = start.chapter; number < end.chapter; number += 1) {
      const verses = Object.keys(chapters[code + '.' + number] ?? {}).map(Number);
      if (!verses.length || verses.some((verse, index) => verse !== index + 1)) return null;
      result[book + '.' + number] = verses.at(-1);
    }
  }
  return result;
}

export function importBatch(catalog, lots, olderReview, findings, printing, epubPath) {
  validateForBundle(catalog, catalog.coverage);
  const source = catalog.sources.find(({ id }) => id === sourceId);
  assert.ok(source && sourceCanBeShown(source) && source.license.evidence.includes(legal), 'Crédito e permissão de Figueiredo ausentes.');
  const docs = lots.flatMap((lot) => {
    const edition = lot.edicao_e_credito;
    assert.ok(edition.edicao_base.includes('1950') && edition.fonte_digital.includes('farinha.epub v1.18') &&
      edition.licenca_reuso.includes(legal), 'Edição diferente da licença registrada.');
    return lot.dias.flatMap(({ data: date, leituras }) => leituras.map((item) => ({ date, item, period: lot.periodo })));
  });
  const days = new Map(catalog.days.map((day) => [day.date, day]));
  const formsAdded = [];
  addChristmasForms(days, docs, formsAdded);
  const blocked = knownBlocklist(olderReview, findings, printing);
  const withheld = [];
  const prepared = [];
  const matchKeys = new Set();
  const status = {};
  for (const { date, item, period } of docs) {
    status[item.status] = (status[item.status] ?? 0) + 1;
    if (item.status !== 'completo') continue;
    const reference = item.referencia_olm;
    const parsed = parseReference(reference);
    const [kind] = roles[item.papel] ?? [];
    const form = days.get(date)?.forms.find(({ id }) => id === item.formulario);
    const slots = form?.readings.filter((row) => row.kind === kind) ?? [];
    const sameRole = kind === 'reading' && form?.id !== 'vigilia'
      ? slots.slice(item.papel === 'segunda_leitura' ? 1 : 0, item.papel === 'segunda_leitura' ? 2 : 1) : slots;
    const options = sameRole.filter((row) => citationKey(row.reference) === citationKey(reference));
    const info = { date, period, form: item.formulario, reference };
    const omit = (reason) => withheld.push({ ...info, reason });
    if (!parsed || options.length !== 1 || options[0].referenceStatus) {
      omit('referência ou formulário divergente do acervo');
      continue;
    }
    const [target] = options;
    const matchKey = JSON.stringify([date, item.formulario, item.papel, citationKey(reference)]);
    if (target.sourceId || target.paragraphs || matchKeys.has(matchKey)) {
      omit('leitura já integrada ou duplicada');
      continue;
    }
    if (!confirmed.has(item.conferencia_da_referencia) || item.variante || item.referencia_com_corte_de_versiculo !== false ||
        !Array.isArray(item.pendencias) || item.pendencias.length || item.mapeamento_para_vulgata?.length ||
        item.numeracao_a_conferir?.length || item.texto_corrompido_na_fonte?.length ||
        parsed.ranges.some(({ start, end }) => start.parts || end.parts)) {
      omit('recorte, variante ou revisão pendente');
      continue;
    }
    const code = item.codigo_epub;
    const psalm = target.psalm;
    if (sourceBookCodes.get(parsed.book) !== code || !Array.isArray(item.versiculos_pendentes) || item.versiculos_pendentes.length ||
        !Array.isArray(item.versiculos) || !item.versiculos.length ||
        (psalm && (item.salmo?.vulgata_figueiredo !== psalm.vulgate ||
          (parsed.psalmNumbers.length === 2 && item.salmo?.lecionario !== psalm.hebrew)))) {
      omit('livro, versículos ou numeração divergente');
      continue;
    }
    const book = source.books?.[parsed.book] ?? parsed.book;
    const issue = item.versiculos.find(({ capitulo, versiculo }) =>
      blocked.has(key(code, capitulo, versiculo)) || knownIssue(key(book, capitulo, versiculo)));
    if (issue) {
      omit('versículo no mapa de achados ou de conferência');
      continue;
    }
    if (item.versiculos.some(({ texto }) => typeof texto !== 'string' || suspiciousVerse(normalize(texto)))) {
      omit('marcação ou ruído material na fonte');
      continue;
    }
    matchKeys.add(matchKey);
    prepared.push({ info, target, item, code, book, parsed });
  }

  const chapterKeys = prepared.flatMap(({ item, code }) => item.versiculos.map(({ capitulo }) => code + '.' + capitulo));
  const { chapters, sha256 } = readFigueiredoChapters(epubPath, chapterKeys);
  assert.ok(lots.every((lot) => lot.epub_sha256 === sha256), 'EPUB diferente do exemplar revisado nos lotes.');
  const added = [];
  const previousPassages = new Map();
  for (const { date, forms } of catalog.days) {
    for (const { readings } of forms) {
      for (const existing of readings) {
        if (existing.sourceId !== sourceId) continue;
        for (const passage of existing.paragraphs.flat()) {
          const [book, chapter, verse] = passage.split('.');
          const code = sourceBookCodes.get(book === 'Job' ? 'Jó' : book);
          if (blocked.has(key(code, chapter, verse))) previousPassages.set(passage, { date, reference: existing.reference, passage });
        }
      }
    }
  }

  for (const { info, target, item, code, book, parsed } of prepared) {
    const omit = (reason) => withheld.push({ ...info, reason });
    const verseKeys = [];
    const values = new Map();
    for (const { capitulo, versiculo, texto } of item.versiculos) {
      const id = key(book, capitulo, versiculo);
      const text = normalize(texto);
      if (values.has(id) || chapters[code + '.' + capitulo]?.[versiculo] !== text ||
          (Object.hasOwn(source.verses, id) && source.verses[id] !== text)) break;
      verseKeys.push(id);
      values.set(id, text);
    }
    if (values.size !== item.versiculos.length) {
      omit('versículo duplicado ou diferente do EPUB ou do acervo');
      continue;
    }
    const chapterEnds = endsForReference(parsed, book, code, chapters);
    const candidate = { ...target, sourceId, paragraphs: [verseKeys] };
    if (!chapterEnds || !passagesMatchReference(candidate, parsed, { ...source, chapterEnds }, target.psalm?.vulgate)) {
      omit('sequência do recorte não corresponde à referência');
      continue;
    }
    for (const [id, value] of values) source.verses[id] = value;
    Object.assign(source.chapterEnds ??= {}, chapterEnds);
    Object.assign(target, candidate);
    added.push(info);
  }
  const counts = { completa: 0, parcial: 0, referencias: 0 };
  for (const day of catalog.days) counts[resolveDay(day, catalog.sources).forms[0].completeness] += 1;
  return { ...validateForBundle(catalog, catalog.coverage), sha256, status, counts,
    verses: Object.keys(source.verses).length, formsAdded, added, withheld, previouslyIntegratedFindings: [...previousPassages.values()] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, epub, previousReview, ...options] = process.argv.slice(2);
  assert.ok(folder && epub && previousReview && options.every((arg) => arg === '--write' || arg === '--first'),
    'Uso: node tools/liturgy/import-figueiredo-batch.mjs PASTA EPUB REVISAO_ANTERIOR [--first] [--write]');
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const files = readdirSync(folder).filter((name) => /^leituras_\d\d_.+\.json$/.test(name)).sort();
  assert.ok(files.some((name) => name.startsWith('leituras_01_')), 'Lote de dezembro e janeiro ausente.');
  const lots = files.filter((name) => !options.includes('--first') || name.startsWith('leituras_01_')).map((name) => read(join(folder, name)));
  const file = new URL('../../src/liturgy/data.json', import.meta.url);
  const catalog = read(file);
  const report = importBatch(catalog, lots, read(previousReview), read(join(folder, 'achados_da_revisao.json')),
    read(join(folder, 'conferir_no_impresso.json')).versiculos, epub);
  if (options.includes('--write')) {
    const { days, ...header } = catalog;
    writeCatalog(file, header, days.map((day) => '    ' + JSON.stringify(day)), 'days', ['[', ']']);
  }
  console.log(JSON.stringify(report, null, 2));
}
