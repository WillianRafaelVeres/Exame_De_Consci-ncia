import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseReference, passagesMatchReference, resolveDay, sourceCanBeShown } from '../../src/liturgy/catalog.ts';
import { writeCatalog } from './adapt-antigravity-2027.mjs';
import { readDigitization } from './digitization-corrections.mjs';
import { knownIssue, readFigueiredoChapters, sourceBookCodes, suspiciousVerse } from './figueiredo-epub.mjs';
import { indexGraphicAnnotations, keepsGraphicMarks } from './graphic-annotations.mjs';
import { validateForBundle } from './validate.mjs';

const sourceId = 'figueiredo-scriptura-1950';
const epubDigest = '4809a90d946199a1373c603b29cdb29cfa541656a98371c8ec4826a79f7e9a28';
const recognized = new Set(['confirmada_cnbb', 'confirmada_cnbb_e_aelf', 'fonte_cnbb_no_app', 'conferida_neste_bloco']);
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const slotKey = ({ date, form, position, variant, reference }) => JSON.stringify([date, form, position, variant ?? null, reference]);

function indexWitnesses(revision) {
  const witnesses = new Map();
  for (const { data: date, formularios } of revision.dias) {
    for (const { id: form, leituras } of formularios) {
      for (const witness of leituras) {
        const key = slotKey({ date, form, position: witness.indice, variant: witness.variante, reference: witness.referencia });
        assert.ok(!witnesses.has(key), 'Prova duplicada: ' + key);
        witnesses.set(key, witness);
      }
    }
  }
  return witnesses;
}

function selection(parsed, psalm, code, book, chapters) {
  const verses = [];
  const ends = {};
  for (const { start, end } of parsed.ranges) {
    const firstChapter = psalm ?? start.chapter;
    const lastChapter = psalm ?? end.chapter;
    for (let chapter = firstChapter; chapter <= lastChapter; chapter++) {
      const chapterText = chapters[code + '.' + chapter];
      if (!chapterText) return null;
      const first = chapter === firstChapter ? start.verse : 1;
      const numbers = Object.keys(chapterText).map(Number);
      if (chapter < lastChapter && !numbers.every((number, i) => number === i + 1)) return null;
      const last = chapter === lastChapter ? end.verse : numbers.at(-1);
      if (!last || last < first) return null;
      if (chapter < lastChapter) ends[book + '.' + chapter] = last;
      for (let verse = first; verse <= last; verse++) {
        if (!Object.hasOwn(chapterText, verse)) return null;
        verses.push({ id: [book, chapter, verse].join('.'), key: [code, chapter, verse].join('.'), raw: chapterText[verse] });
      }
    }
  }
  return { verses, ends };
}

export function extractFigueiredoCycle(catalog, epub, evidence) {
  const initial = validateForBundle(catalog);
  const source = catalog.sources.find(({ id }) => id === sourceId);
  assert.ok(source && sourceCanBeShown(source), 'Edição Figueiredo indisponível.');
  assert.equal(evidence.revision.epub_sha256, epubDigest, 'A revisão precisa corresponder ao EPUB aprovado.');
  const witnesses = indexWitnesses(evidence.revision);
  const signals = new Set(evidence.signals.map(({ id }) => id.replace(/^Jó\./, 'Job.')));
  const graphics = indexGraphicAnnotations(evidence.graphics, epubDigest);
  const issues = Map.groupBy(evidence.reviews, ({ codigo, capitulo, versiculo }) => [codigo, capitulo, versiculo].join('.'));
  const candidates = [];
  const held = [];
  const needed = new Set();

  function prepare(target, record, kind) {
    if (target.sourceId || target.paragraphs) return;
    const deny = (reason) => held.push({ ...record, reason });
    const witness = witnesses.get(slotKey(record));
    const parsed = parseReference(target.reference);
    if (!parsed || parsed.ranges.some(({ start, end }) => start.parts || end.parts) ||
        witness?.recortes?.length || witness?.mapeamento_para_vulgata?.length ||
        parsed.book === 'Tb' || (parsed.book === 'Est' && parsed.ranges.some(({ start }) => start.chapter === 4))) {
      return deny('recorte, numeração ou recensão exige prova específica');
    }
    if (target.referenceStatus || !witness || !recognized.has(witness.conferencia_da_referencia) ||
        (witness.referencia_adotada && witness.referencia_adotada !== target.reference) ||
        witness.pendencias?.length || witness.tipo !== kind) {
      return deny('referência ou formulário exige confirmação');
    }
    const code = sourceBookCodes.get(parsed.book);
    const psalm = target.psalm?.vulgate;
    if (!code || witness.codigo_epub !== code || (parsed.psalmNumbers && !psalm)) {
      return deny('livro ou numeração do salmo divergente');
    }
    for (const { start, end } of parsed.ranges) {
      for (let chapter = psalm ?? start.chapter; chapter <= (psalm ?? end.chapter); chapter++) needed.add(code + '.' + chapter);
    }
    candidates.push({ target, record, parsed, code, psalm, witness });
  }

  for (const { date, forms } of catalog.days) {
    for (const { id: form, readings } of forms) {
      for (const [position, target] of readings.entries()) {
        prepare(target, { date, form, position, reference: target.reference }, target.kind);
        for (const option of target.relatedReferences ?? []) {
          prepare(option, { date, form, position, variant: option.label, reference: option.reference }, target.kind);
        }
      }
    }
  }

  const { chapters, sha256 } = readFigueiredoChapters(epub, needed, { allowMissing: true });
  assert.equal(sha256, epubDigest, 'O EPUB não corresponde à edição aprovada.');
  const imported = [];
  for (const { target, record, parsed, code, psalm, witness } of candidates) {
    const book = source.books?.[parsed.book] ?? parsed.book;
    const selected = selection(parsed, psalm, code, book, chapters);
    const ids = selected?.verses.map(({ id }) => id);
    if (!ids?.length || new Set(ids).size !== ids.length ||
        ids.join() !== witness.versiculos?.map(({ id }) => id).join()) {
      held.push({ ...record, reason: 'sequência do EPUB difere da versificação registrada' });
      continue;
    }
    const reading = { sourceId, paragraphs: [ids] };
    if (!passagesMatchReference(reading, parsed, { ...source, chapterEnds: selected.ends }, psalm)) {
      held.push({ ...record, reason: 'sequência de versículos difere da referência' });
      continue;
    }

    const verses = [];
    const graphicMarks = [];
    for (const { id, key, raw } of selected.verses) {
      const stop = (reason) => held.push({ ...record, verse: id, reason });
      const correction = evidence.digitization.corrections.get(id);
      const existing = source.verses[id];
      const proof = source.verseEvidence?.[id];
      if (evidence.digitization.blocked.has(id) || correction?.erro_do_impresso) {
        stop('divergência ou decisão editorial documentada');
        break;
      }
      if (correction && correction.antes === raw && (!existing || existing === correction.depois) &&
          !suspiciousVerse(correction.depois)) {
        verses.push({ id, text: correction.depois, proof: correction.proof });
        continue;
      }
      if (existing && proof && !suspiciousVerse(existing)) {
        verses.push({ id, text: existing, proof });
        continue;
      }
      const reports = issues.get(key);
      const graphic = keepsGraphicMarks(graphics.get(id), raw, reports);
      if (correction || signals.has(id) || knownIssue(id) || suspiciousVerse(raw) || (existing && existing !== raw) ||
          (reports && !graphic)) {
        stop(reports?.[0]?.motivo ?? 'texto registrado diverge ou contém sinal de digitalização');
        break;
      }
      if (graphic) graphicMarks.push(id);
      verses.push({ id, text: raw });
    }
    if (verses.length !== selected.verses.length) continue;
    for (const { id, text, proof } of verses) {
      source.verses[id] = text;
      if (proof) (source.verseEvidence ??= {})[id] ??= proof;
    }
    for (const [id, last] of Object.entries(selected.ends)) {
      source.chapterEnds ??= {};
      assert.ok(!source.chapterEnds[id] || source.chapterEnds[id] === last, 'Fim de capítulo divergente: ' + id);
      source.chapterEnds[id] = last;
    }
    Object.assign(target, reading);
    imported.push({ ...record, ...(graphicMarks.length ? { graphicMarks } : {}) });
  }
  const coverage = { complete: 0, partial: 0, references: 0, completeWithOptions: 0 };
  for (const day of catalog.days) {
    const { forms } = resolveDay(day, catalog.sources);
    const main = forms[0].completeness;
    coverage[main === 'completa' ? 'complete' : main === 'parcial' ? 'partial' : 'references']++;
    if (forms.every(({ completeness, readings }) => completeness === 'completa' &&
      readings.every(({ relatedReferences }) => relatedReferences?.every(({ text }) => text?.paragraphs?.length) !== false))) {
      coverage.completeWithOptions++;
    }
  }
  return { initial, result: validateForBundle(catalog), coverage, sha256, imported, held };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [revisionDir, epub, oldReview, lotReview, printReview, facsimileFile, checklist, digitizationFolder, ...flags] = process.argv.slice(2);
  const graphicFlag = flags.indexOf('--graphics');
  const graphicPath = graphicFlag === -1 ? undefined : flags.splice(graphicFlag, 2)[1];
  assert.ok(digitizationFolder && (graphicFlag === -1 || graphicPath && !graphicPath.startsWith('--')) &&
    flags.every((flag) => flag === '--write'),
    'Uso: node tools/liturgy/extract-figueiredo-cycle.mjs REVISAO EPUB REVISAO_ANTERIOR ACHADOS_LOTE2 CONFERIR_NO_IMPRESSO FACSIMILE SINAIS DIGITALIZACAO [--graphics MAPA] [--write]');
  const path = new URL('../../src/liturgy/data.json', import.meta.url);
  const catalog = read(path);
  const report = extractFigueiredoCycle(catalog, epub, {
    revision: read(resolve(revisionDir, 'pacote_liturgia_2027.json')),
    signals: read(checklist),
    graphics: graphicPath ? read(graphicPath) : undefined,
    reviews: [...read(oldReview).filter(({ bloqueia, classe }) => bloqueia || classe === 'sobra'),
      ...read(lotReview), ...read(printReview).versiculos.map((row) => ({ ...row, fromPrint: true }))],
    digitization: readDigitization(digitizationFolder, read(facsimileFile)),
  });
  if (flags.includes('--write')) {
    const { days, ...header } = catalog;
    writeCatalog(path, header, days.map((day) => '    ' + JSON.stringify(day)), 'days', ['[', ']']);
  }
  console.log(JSON.stringify(report, null, 2));
}
