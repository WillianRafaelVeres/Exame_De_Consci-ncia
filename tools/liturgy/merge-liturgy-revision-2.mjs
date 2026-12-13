import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { combinedPsalmMatches, equivalentReferenceNotation, parseCombinedPsalm, parseReference, passagesMatchReference, resolveDay, sourceCanBeShown, verseKey } from '../../src/liturgy/catalog.ts';
import { writeCatalog } from './adapt-antigravity-2027.mjs';
import { applyDigitization, readDigitization } from './digitization-corrections.mjs';
import { knownIssue, readFigueiredoChapters, sourceBookCodes, suspiciousVerse } from './figueiredo-epub.mjs';
import { indexGraphicAnnotations, keepsGraphicMarks } from './graphic-annotations.mjs';
import { validateForBundle } from './validate.mjs';

const sourceId = 'figueiredo-scriptura-1950';
const cnbb = 'https://liturgiadiaria.edicoescnbb.com.br/';
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const acceptedStates = new Set(['pronto', 'pronto_com_recorte']);
const confirmed = new Set(['confirmada_cnbb', 'confirmada_cnbb_e_aelf', 'fonte_cnbb_no_app', 'conferida_neste_bloco']);
const normalized = (s) => s.replace(/\s+/gu, ' ').trim();

function proofFor(parts, witness, fromSupplement, fragments, indexed, aligned) {
  if ((witness.recortes ?? []).some((cut) => !parts.includes(cut.id + cut.incisos) && !aligned.has(cut.id + cut.incisos))) return false;
  if (!parts.length) return true;
  const cuts = parts.map((id) => fragments.get(id));
  if (!cuts.every((cut) => cut?.confianca === 'alta' && cut.prova?.trim())) return false;
  if (fromSupplement) {
    const norm = witness.confirmacao_normativa;
    return Boolean(norm?.norma_romana?.local.includes('OLM1981') &&
      /^https:\/\/espacoliturgicocnbb\.com\.br\//.test(norm.confirmacao_brasileira?.local ?? ''));
  }
  return witness.conferencia_brasileira?.url === cnbb ||
    parts.every((id) => indexed.has(id) || /\b(?:CNBB|brasileir[oa])\b/iu.test(fragments.get(id).prova));
}

function indexNumbering(document, digest) {
  const findings = new Map();
  if (!document) return findings;
  assert.equal(document.epubSha256, digest, 'Mapeamento de numeração de outro EPUB.');
  for (const row of document.records) {
    const reference = parseReference(row.reference);
    const mapped = parseReference(row.numbering?.reference);
    const key = [row.date, row.form, row.readingIndex, row.reference].join('/');
    assert.ok(reference && mapped?.book === reference.book && row.numbering.status === 'conferido' &&
      row.numbering.note?.trim() && confirmed.has(row.confirmation) &&
      row.ids?.length && row.ids.every((id) => verseKey.test(id)) && !findings.has(key), 'Numeração sem prova: ' + key);
    findings.set(key, row);
  }
  return findings;
}

function indexRegionalSelections(document, digest) {
  const findings = new Map();
  if (!document) return findings;
  assert.equal(document.epubSha256, digest, 'Recortes de outro EPUB.');
  for (const row of document.records) {
    const key = [row.date, row.form, row.readingIndex, row.reference].join('/');
    const reference = parseReference(row.reference);
    assert.ok(reference && row.ids?.length && row.ids.every((id) => verseKey.test(id)) &&
      row.fragments?.length && row.fragments.every(({ id, whole, slice, prova }) =>
        verseKey.test(whole) && id.replace(/[a-z]+$/, '') === whole && row.ids.includes(id) &&
        id !== whole && slice?.trim() && prova?.trim()) && !findings.has(key),
      'Recorte regional sem prova: ' + key);
    if (row.numbering) {
      assert.ok(row.numbering.status === 'conferido' && row.numbering.note?.trim() &&
        parseReference(row.numbering.reference)?.book === reference.book, 'Numeração do recorte inválida: ' + key);
    }
    findings.set(key, row);
  }
  return findings;
}

function capturedCuts(captures, record, ids, witness, parsed, raw, proposed) {
  const cuts = witness.recortes ?? [];
  const official = captures?.[record.date]?.some((header) =>
    header === record.reference || header.startsWith(record.reference + ' (R.'));
  if (!official || witness.conferencia_da_referencia !== 'confirmada_cnbb_e_aelf' ||
      !cuts.length || cuts.length !== ids.length ||
      !cuts.every(({ confianca, prova }) => confianca === 'alta' && prova?.trim()) ||
      !cuts.some(({ prova }) => /\b(?:AELF|CNBB)\b/.test(prova)) ||
      cuts.some(({ prova }) => /não mostra|não segue|outros versículos|AELF não|por estrutura|cronolog/iu.test(prova))) return [];

  const confirmed = [];
  for (const id of ids) {
    const whole = id.replace(/[a-z]+$/, '');
    const label = id.slice(whole.length);
    const full = raw.get(whole)?.texto;
    const text = proposed.verses[id];
    if (!full || !text || !full.includes(text)) return [];
    const cut = cuts.find(({ id, texto }) => id === whole && texto === text);
    if (!cut) return [];
    if (label !== cut.incisos) {
      const [, chapter, verse] = whole.split('.');
      const startsOpenRange = parsed.ranges.some(({ start, end }) =>
        (parsed.psalmNumbers?.[0] ?? start.chapter) === Number(chapter) &&
        start.verse === Number(verse) && start.parts === label &&
        (end.chapter > start.chapter || end.verse > start.verse));
      if (!startsOpenRange || !cut.incisos.startsWith(label) || !full.endsWith(text)) return [];
    }
    confirmed.push({ id, cut, label });
  }
  return confirmed;
}

function indexBrazilianCuts(rows) {
  const referenceProof = new Map();
  const cutProof = new Map();
  const eligible = new Set(['corte_resolvido', 'equivalente', 'manter_app_confirmado']);
  for (const row of rows) {
    if (row.url !== cnbb || row.variante || row.falta || !eligible.has(row.conclusao) ||
        row.referencia_app !== row.referencia_br || !row.opcoes_br?.includes(row.referencia_app)) continue;
    referenceProof.set([row.data, row.formulario, row.referencia_app].join('/'), row);
    for (const cut of row.cortes ?? []) {
      if (cut.confianca !== 'alta' || !cut.texto?.trim() || !/^[a-z]+$/.test(cut.incisos ?? '') ||
          !row.versiculos_vulgata?.some(([code, chapter, verse, parts]) =>
            code === cut.codigo && chapter === cut.cap && verse === cut.vers && parts === cut.incisos)) continue;
      const key = [cut.codigo, cut.cap, cut.vers + cut.incisos].join('.');
      const proof = { ...cut, date: row.data, reference: row.referencia_br };
      if (!cutProof.has(key)) cutProof.set(key, proof);
      else if (cutProof.get(key)?.texto !== proof.texto) cutProof.set(key, null);
    }
  }
  return { referenceProof, cutProof };
}

const imageReference = /^https:\/\/archive\.org\/details\/[^/]+\/page\/n\d+$/;

function consecutiveImageReferences(value) {
  const pages = value?.split(' ; ') ?? [];
  if (!pages.length || pages.length > 2 || !pages.every((url) => imageReference.test(url))) return false;
  if (pages.length === 1) return true;
  const [first, second] = pages.map((page) => page.split('/page/n'));
  return first[0] === second[0] && Number(second[1]) === Number(first[1]) + 1;
}

function scanEvidence(row, faithful = false) {
  if (!imageReference.test(row?.imagem) || !Number.isInteger(row.volume) ||
      !row.imagem.endsWith('/page/n' + row.indice_da_imagem)) return null;
  const matches = faithful ? row.veredito === 'fiel' && !row.mudou
    : ['corrigido', 'nota_removida'].includes(row.veredito) && row.o_que_mudou?.length;
  if (!matches) return null;
  return { edition: 'Figueiredo · Editôra das Américas, 1950',
    credit: 'Transcrição cotejada com o fac-símile da edição Figueiredo de 1950, via Internet Archive.',
    reference: row.imagem };
}

function historicalProof(id, witness, value, comparison) {
  const proof = witness.prova;
  if (!proof || id === 'Gn.50.22' || !imageReference.test(proof.url) ||
      !Number.isInteger(proof.ano) || proof.ano < 1700 || proof.ano > 1900 ||
      !proof.edicao?.trim() || !proof.credito?.trim()) return null;
  const licensed = comparison.alternate.get(id);
  if (!licensed || licensed.resultado !== 'resolvido_outra_edicao' || licensed.texto_final !== value ||
      licensed.url_pagina !== proof.url || licensed.leitura_na_fonte !== proof.leitura_na_fonte) return null;
  if (proof.ano >= 1828) {
    const second = comparison.catholic.get(id);
    if (second?.resultado !== 'confirma' || !consecutiveImageReferences(second.url_pagina) || !second.ponto_decisivo?.trim()) return null;
  }
  return { edition: proof.edicao.length <= 200 ? proof.edicao : proof.edicao.slice(0, 196) + '…',
    credit: 'Cotejo com Figueiredo, ' + proof.ano + ' (' + proof.local_editora + '). ' + proof.credito,
    reference: proof.url };
}

function exactNumbering(reference, parsed, witness, code) {
  const notes = witness.mapeamento_para_vulgata ?? [];
  if (!notes.length || !parsed || parsed.ranges.some(({ start, end }) =>
    start.chapter !== end.chapter || start.parts || end.parts)) return null;
  const psalmChapter = parsed.psalmNumbers?.[0];
  const input = parsed.ranges.flatMap(({ start, end }) =>
    Array.from({ length: end.verse - start.verse + 1 }, (_, i) => [psalmChapter ?? start.chapter, start.verse + i]));
  const changes = new Map();
  const add = (from, ...to) => {
    const key = from.join(',');
    if (changes.has(key)) return false;
    changes.set(key, to);
    return true;
  };
  for (const note of notes) {
    const atom = /^(\d+),(\d+) → (\d+),(\d+)(?: e (\d+),(\d+))?$/.exec(note);
    if (atom) {
      const numbers = atom.slice(1, 5).map(Number);
      const extra = atom[5] ? [[Number(atom[5]), Number(atom[6])]] : [];
      if (extra.length && (extra[0][0] !== numbers[2] || extra[0][1] !== numbers[3] + 1)) return null;
      if (!add(numbers.slice(0, 2), numbers.slice(2), ...extra)) return null;
      continue;
    }
    const prefix = reference + ' → ' + code + ' ';
    if (!note.startsWith(prefix)) return null;
    const document = note.slice(prefix.length);
    const chapter = /^o capítulo (\d+) é o (\d+) na Vulgata$/.exec(document);
    if (chapter) {
      const origin = Number(chapter[1]);
      if (psalmChapter || input.some(([number]) => number !== origin)) return null;
      for (const atom of input) if (!add(atom, [Number(chapter[2]), atom[1]])) return null;
      continue;
    }
    const psalmSequence = psalmChapter && /^(\d+(?:\.\d+)+) é (\d+(?:\.\d+)+) na Vulgata$/.exec(document);
    if (psalmSequence) {
      const first = psalmSequence[1].split('.').map(Number);
      const second = psalmSequence[2].split('.').map(Number);
      if (first.length !== second.length) return null;
      for (const [i, number] of first.entries()) if (!add([psalmChapter, number], [psalmChapter, second[i]])) return null;
      continue;
    }
    const interval = /^(\d+),(\d+)-(\d+) é (\d+),(\d+)-(\d+) na Vulgata$/.exec(document);
    if (!interval) return null;
    const [fromChapter, first, last, toChapter, firstMapped, lastMapped] = interval.slice(1).map(Number);
    if (last < first || last - first !== lastMapped - firstMapped) return null;
    for (let i = 0; i <= last - first; i++) {
      if (!add([fromChapter, first + i], [toChapter, firstMapped + i])) return null;
    }
  }
  const knownAtoms = new Set(input.map((atom) => atom.join(',')));
  if ([...changes.keys()].some((key) => !knownAtoms.has(key))) return null;
  const mapped = input.flatMap((atom) => changes.get(atom.join(',')) ?? [atom]);
  if (mapped.some(([chapter, number], i) => chapter < 1 || number < 1 ||
      (i && (chapter < mapped[i - 1][0] || chapter === mapped[i - 1][0] && number <= mapped[i - 1][1])))) return null;
  if (psalmChapter && mapped.some(([chapter]) => chapter !== psalmChapter)) return null;
  const groups = [];
  for (const [chapter, number] of mapped) {
    const last = groups.at(-1);
    if (last?.chapter === chapter && last.end + 1 === number) last.end = number;
    else groups.push({ chapter, start: number, end: number });
  }
  const verses = ({ start, end }) => String(start) + (end === start ? '' : '-' + end);
  let next;
  if (psalmChapter) next = reference.split(',')[0] + ',' + groups.map(verses).join('.');
  else {
    const chapters = Map.groupBy(groups, ({ chapter }) => chapter);
    next = parsed.book + ' ' + [...chapters].map(([chapter, ranges]) => chapter + ',' + ranges.map(verses).join('.')).join('; ');
  }
  return parseReference(next) ? { note: notes.join('; ').slice(0, 300), status: 'conferido', reference: next } : null;
}

function rejoinedVerse(parsed, id, psalmChapter) {
  const match = /\.(\d+)\.(\d+)(ab(?:c(?:d)?)?)$/.exec(id);
  if (!match) return false;
  const [, chapter, verse, parts] = match;
  const isVerse = (point) => (psalmChapter ?? point.chapter) === Number(chapter) && point.verse === Number(verse);
  return parsed.ranges.some(({ end }, i) => {
    const next = parsed.ranges[i + 1]?.start;
    return next && isVerse(end) && isVerse(next) && end.parts && next.parts && end.parts + next.parts === parts;
  });
}

function printedPsalmTitle(text, scan) {
  return Boolean(/^Salmo (?:do mesmo |de )?[^.]{1,30}\. /u.test(text) &&
    scanEvidence(scan, true) && scan.conferido === text &&
    !suspiciousVerse(text.slice(text.indexOf('.') + 1).trim()));
}

export function mergeRevision2(base, candidate, revision, complement, epub, reviews, evidence, onlyChristmas = false) {
  const issues = Map.groupBy(reviews, ({ codigo, capitulo, versiculo }) => [codigo, capitulo, versiculo].join('.'));
  const graphics = indexGraphicAnnotations(evidence.graphics, revision.epub_sha256);
  const mappings = indexNumbering(evidence.numberingMap, revision.epub_sha256);
  const regionalSelections = indexRegionalSelections(evidence.regionalSelections, revision.epub_sha256);
  const blocked = new Set(reviews.map(({ codigo, capitulo, versiculo }) => [codigo, capitulo, versiculo].join('.')));
  const material = new Set(reviews.filter(({ bloqueia, classe }) => bloqueia || classe === 'sobra')
    .map(({ codigo, capitulo, versiculo }) => [codigo, capitulo, versiculo].join('.')));
  const explicitMaterial = new Set(reviews.filter(({ fromPrint, bloqueia, classe }) => !fromPrint && (bloqueia || classe === 'sobra'))
    .map(({ codigo, capitulo, versiculo }) => [codigo, capitulo, versiculo].join('.')));
  const scans = new Map(evidence.facsimiles.map((row) => [row.id, row]));
  const comparison = {
    alternate: new Map(evidence.otherEditions.map((row) => [row.id, row])),
    catholic: new Map(evidence.catholicEditions.map((row) => [row.id, row])),
  };
  const initial = validateForBundle(base, base.coverage);
  const editorial = evidence.editorial;
  const signals = new Set(editorial?.map(({ id }) => id.replace(/^Jó\./, 'Job.')) ?? []);
  const digitization = evidence.digitization;
  const digital = digitization?.corrections ?? new Map();
  const findSignal = (witness) => witness.versiculos?.find(({ id }) => {
    const key = id.replace(/^Jó\./, 'Job.');
    const correction = digital.get(key);
    return digitization?.blocked.has(key) || (signals.has(key) && (!correction || correction.erro_do_impresso));
  });
  const pendingEditorial = new Set(['Gn.50.22', 'Mt.9.15', 'Sl.80.6']);
  const requiresDecision = (date, witness) => Boolean(editorial && witness.versiculos?.some(({ id }) =>
    pendingEditorial.has(id) || (date === '2027-08-02' && id === 'Nm.11.4') ||
    (date === '2027-10-12' && id === 'Est.7.2')));
  const provenNotation = new Map(evidence.notation.map((row) =>
    [row.data + '/' + row.referencia_no_app, row.notacao_que_o_app_aceita]));
  assert.deepEqual(candidate.coverage, base.coverage);
  const original = base.sources.find(({ id }) => id === sourceId);
  const { referenceProof, cutProof } = indexBrazilianCuts(evidence.brazilianReferences ?? []);
  const approvedPassages = new Set(base.days.flatMap(({ forms }) => forms.flatMap(({ readings }) =>
    readings.flatMap((reading) => reading.sourceId === sourceId ? reading.paragraphs?.flat() ?? [] : []))));
  const proposed = candidate.sources.find(({ id }) => id === sourceId);
  assert.ok(original && proposed && sourceCanBeShown(original));
  const digitalReport = digitization ? applyDigitization(original, digitization) : null;
  assert.equal(proposed.edition, original.edition);
  assert.equal(proposed.credit, original.credit);
  const index = (date, form, position) => [date, form, position].join('/');
  const listing = new Map();
  const options = new Map();
  for (const day of revision.dias) {
    for (const form of day.formularios) {
      for (const witness of form.leituras) {
        if (witness.variante) {
          const key = [day.data, form.id, witness.indice, witness.variante, witness.referencia].join('/');
          options.set(key, { data: day.data, formulario: form.id, indice: witness.indice,
            variante: witness.variante, leitura: witness, supplement: false });
          continue;
        }
        const key = index(day.data, form.id, witness.indice);
        assert.ok(!listing.has(key), 'Leitura duplicada no registro: ' + key);
        listing.set(key, witness);
      }
    }
  }
  const supplement = new Map(complement.filter((row) => !row.variante).map(({ data, formulario, indice, leitura }) =>
    [index(data, formulario, indice), leitura]));
  const candidateDays = new Map(candidate.days.map((day) => [day.date, day]));
  assert.equal(candidateDays.size, base.days.length);
  const prepared = [];
  const held = [];
  for (const day of base.days) {
    if (onlyChristmas && !['2026-12-24', '2026-12-25'].includes(day.date)) continue;
    for (const form of day.forms) {
      const submitted = candidateDays.get(day.date)?.forms.find(({ id }) => id === form.id);
      assert.ok(submitted && submitted.readings.length === form.readings.length, day.date + ' · formulário incompatível');
      for (const [position, target] of form.readings.entries()) {
        if (target.paragraphs || target.sourceId) continue;
        const key = index(day.date, form.id, position);
        const addedEvidence = supplement.get(key);
        const witness = addedEvidence ?? listing.get(key);
        const item = submitted.readings[position];
        const record = { date: day.date, form: form.id, reference: target.reference };
        const omit = (reason) => held.push({ ...record, reason });
        const combined = target.kind === 'psalm' ? parseCombinedPsalm(target.reference) : null;
        const normalizedRef = provenNotation.get(day.date + '/' + target.reference);
        const notation = normalizedRef && equivalentReferenceNotation(target.reference, normalizedRef) ? normalizedRef : null;
        const sameReference = (value) => value === target.reference || notation && value === notation;
        if ((target.referenceStatus && !combined && !notation) || !witness || !acceptedStates.has(witness.estado) || witness.pendencias?.length) {
          omit('referência ou evidência pendente');
          continue;
        }
        if (item.kind !== target.kind || witness.tipo !== target.kind || !sameReference(witness.referencia) ||
            !sameReference(item.reference) || (witness.referencia_adotada && !sameReference(witness.referencia_adotada)) ||
            (!confirmed.has(witness.conferencia_da_referencia) && !addedEvidence &&
              !referenceProof.has([day.date, form.id, target.reference].join('/')) &&
              !(witness.conferencia_brasileira?.url === cnbb && witness.conferencia_brasileira.opcoes_br?.includes(target.reference)))) {
          omit('referência, papel ou formulário diverge do acervo');
          continue;
        }
        if (requiresDecision(day.date, witness)) {
          omit('decisão editorial pendente');
          continue;
        }
        const signal = findSignal(witness);
        if (signal) {
          held.push({ ...record, verse: signal.id, reason: 'sinal de digitalização pendente de cotejo' });
          continue;
        }
        const parsed = combined?.[0] ?? parseReference(notation ?? target.reference);
        const code = witness.codigo_epub;
        const regional = regionalSelections.get(key + '/' + target.reference);
        const regionalSelection = !combined && !notation && !regional?.variant ? regional : undefined;
        const mapping = !combined && !notation && witness.mapeamento_para_vulgata?.length
          ? mappings.get(key + '/' + target.reference) : undefined;
        const provenMapping = mapping?.confirmation === witness.conferencia_da_referencia ? mapping : undefined;
        const numbering = regionalSelection?.numbering ?? provenMapping?.numbering ?? (item.numbering && !combined && !notation
          ? exactNumbering(target.reference, parsed, witness, code) : null);
        const exact = numbering ? parseReference(numbering.reference) : parsed;
        if (!parsed || !code || ['Tb'].includes(parsed.book) || (parsed.book === 'Est' && parsed.ranges.some(r => r.start.chapter === 4)) ||
            sourceBookCodes.get(parsed.book) !== code || (item.numbering && !numbering && !(notation && witness.mapeamento_para_vulgata?.length === 1 &&
              /^Vírgula no lugar de ponto\.$/.test(witness.mapeamento_para_vulgata[0]))) ||
            witness.versiculos?.some(({ id }) => id === 'Gn.50.22')) {
          omit('livro, recensão ou numeração exige conferência');
          continue;
        }
        const book = original.books?.[parsed.book] ?? parsed.book;
        const fragments = new Map((witness.recortes ?? []).map((cut) => [cut.id + cut.incisos, cut]));
        const raw = new Map((witness.versiculos ?? []).map((verse) => [verse.id, verse]));
        const ids = regionalSelection?.ids ?? provenMapping?.ids ?? (addedEvidence || combined
          ? [...raw.keys()].map((id) => [...fragments.keys()].find((slice) => fragments.get(slice).id === id) ?? id)
          : (item.paragraphs ?? []).flat());
        const rejoined = new Set(ids.filter((id) => witness.estado === 'pronto' && !fragments.has(id) &&
          rejoinedVerse(parsed, id, (notation ? item.psalm : target.psalm)?.vulgate)));
        const indexed = new Map();
        const aligned = new Set();
        for (const fragment of regionalSelection?.fragments ?? []) {
          const { id, whole, slice, prova, reunido } = fragment;
          const full = raw.get(whole)?.texto;
          if (proposed.verses[id] !== slice || !full?.includes(slice) || (reunido && slice !== full)) continue;
          for (const cut of witness.recortes ?? []) {
            if (cut.id === whole && cut.texto === slice && cut.confianca === 'alta') aligned.add(cut.id + cut.incisos);
          }
          indexed.set(id, prova);
          if (reunido) rejoined.add(id);
          else fragments.set(id, { id: whole, incisos: id.slice(whole.length), confianca: 'alta', texto: slice, prova });
        }
        const idsWithCuts = ids.filter((id) => /[a-z]$/.test(id) && !rejoined.has(id));
        if (!addedEvidence && !combined) {
          for (const { id, cut, label } of capturedCuts(evidence.cnbbCaptures, record, idsWithCuts, witness, exact, raw, proposed)) {
            aligned.add(cut.id + cut.incisos);
            indexed.set(id, 'Cabeçalho da CNBB de ' + record.date + ' e limites registrados da AELF');
            fragments.set(id, { ...cut, incisos: label });
          }
          for (const id of idsWithCuts) {
            const [, chapter, suffix] = id.split('.');
            const match = /^(\d+)([a-z]+)$/.exec(suffix);
            if (!match) continue;
            const [, number, parts] = match;
            const text = proposed.verses[id];
            const existing = fragments.get(id);
            if (!text || (existing && existing.texto !== text)) continue;
            const regional = cutProof.get([code, chapter, suffix].join('.'));
            if (regional?.texto !== text) continue;
            const proof = 'Conferência brasileira de ' + regional.date + ' · ' + regional.reference;
            indexed.set(id, proof);
            fragments.set(id, { id: [book, chapter, number].join('.'), incisos: parts, texto: text,
              confianca: 'alta', prova: proof });
          }
        }
        if (!ids.length || !ids.every((id) => verseKey.test(id) && id.startsWith(book + '.')) ||
            new Set(ids).size !== ids.length || !proofFor(idsWithCuts, witness, Boolean(addedEvidence), fragments, indexed, aligned)) {
          omit('recorte sem prova suficiente ou dados incompletos');
          continue;
        }
        const exam = ids.map((id) => {
          const [, chapter, tail] = id.split('.');
          const [, number, parts] = /^(\d+)([a-z]*)$/.exec(tail);
          const whole = [book, chapter, number].join('.');
          const full = raw.get(whole);
          const slice = fragments.get(id);
          const text = addedEvidence || combined ? (parts ? slice?.texto : full?.texto) : proposed.verses[id];
          const correction = digital.get(whole);
          const preview = (!parts || rejoined.has(id)) && correction &&
            (text === correction.antes || text === correction.depois) ? correction.depois : text;
          return { id, chapter, number, whole, full, slice, parts, text, preview, reunited: rejoined.has(id) };
        });
        if (exam.some(({ text, preview, full, slice, parts, whole, reunited }) => !text || !full?.texto ||
            (suspiciousVerse(preview) && !(code === 'ps' && printedPsalmTitle(preview, scans.get(whole)))) ||
            (parts && !reunited && (slice?.texto !== text || slice.confianca !== 'alta')))) {
          omit('versículo depende de correção, outra edição ou revisão');
          continue;
        }
        prepared.push({ target, record, code, parsed: exact, combined, numbering, notation, psalm: notation ? item.psalm : target.psalm,
          book, exam, fromSupplement: Boolean(addedEvidence), indexed });
      }
    }
  }

  for (const row of complement.filter((entry) => entry.variante)) {
    const key = [row.data, row.formulario, row.indice, row.variante, row.leitura.referencia].join('/');
    options.set(key, { ...row, supplement: true });
  }
  const complementVariantsPending = [];
  const relatedHeld = [];
  for (const { data: date, formulario: form, indice, variante, leitura, supplement: isSupplement } of options.values()) {
    if (onlyChristmas && !['2026-12-24', '2026-12-25'].includes(date)) continue;
    const record = { date, form, variant: variante, reference: leitura.referencia };
    const host = base.days.find((day) => day.date === date)?.forms.find(({ id }) => id === form)?.readings[indice];
    const target = host?.relatedReferences?.find(({ label, reference }) => label === variante && reference === leitura.referencia);
    if (target?.paragraphs) continue;
    const signal = findSignal(leitura);
    if (signal || requiresDecision(date, leitura)) {
      relatedHeld.push({ ...record, verse: signal?.id, reason: signal ? 'sinal de digitalização pendente de cotejo' : 'decisão editorial pendente' });
      continue;
    }
    const norm = leitura.confirmacao_normativa;
    const confirmedNorm = norm?.norma_romana?.local.includes('OLM1981') &&
      /^https:\/\/(?:espacoliturgicocnbb\.com\.br|diocese-sjc\.org\.br)\//.test(norm.confirmacao_brasileira?.local ?? '');
    const confirmedVariant = isSupplement ? confirmedNorm : confirmed.has(leitura.conferencia_da_referencia);
    const parsed = parseReference(leitura.referencia);
    const indexedVariant = regionalSelections.get(index(date, form, indice) + '/' + leitura.referencia);
    const selection = indexedVariant?.variant === variante &&
      indexedVariant?.confirmation === leitura.conferencia_da_referencia ? indexedVariant : undefined;
    if (!target || target.referenceStatus || host.kind !== leitura.tipo || !parsed ||
        !acceptedStates.has(leitura.estado) || leitura.pendencias?.length ||
        (!selection && (leitura.recortes?.length || parsed.ranges.some(({ start, end }) => start.parts || end.parts))) ||
        !confirmedVariant ||
        sourceBookCodes.get(parsed.book) !== leitura.codigo_epub || !leitura.versiculos?.length) {
      (isSupplement ? complementVariantsPending : relatedHeld).push({ ...record, reason: 'referência, recorte ou fonte da variante pendente' });
      continue;
    }
    const book = original.books?.[parsed.book] ?? parsed.book;
    const raw = new Map(leitura.versiculos.map((verse) => [verse.id, verse]));
    const ids = selection?.ids ?? [...raw.keys()];
    const exam = ids.map((id) => {
      const whole = id.replace(/[a-z]+$/, '');
      const parts = id.slice(whole.length);
      const full = raw.get(whole);
      const slice = selection?.fragments.find((entry) => entry.id === id);
      const [, chapter, number] = whole.split('.');
      return { id, whole, full, chapter, number, parts, text: parts ? slice?.slice : full?.texto };
    });
    if (new Set(ids).size !== ids.length || exam.some(({ id, text, whole, full, parts }) => {
      const correction = digital.get(whole);
      const preview = !parts && correction && (text === correction.antes || text === correction.depois) ? correction.depois : text;
      return !verseKey.test(id) || !id.startsWith(book + '.') || suspiciousVerse(preview) ||
        !full?.texto || (parts && !full.texto.includes(text));
    })) {
      (isSupplement ? complementVariantsPending : relatedHeld).push({ ...record, reason: 'versículo da variante incompleto ou em revisão' });
      continue;
    }
    const indexed = selection ? new Map(selection.fragments.map(({ id, prova }) => [id, prova])) : undefined;
    prepared.push({ target, record, code: leitura.codigo_epub, parsed, book, exam, fromSupplement: isSupplement, indexed });
  }

  const chaptersToVerify = new Set();
  for (const { code, parsed, exam } of prepared) {
    for (const { chapter } of exam) chaptersToVerify.add(code + '.' + chapter);
    for (const { start, end } of parsed.ranges) {
      for (let chapter = start.chapter; chapter < end.chapter; chapter++) chaptersToVerify.add(code + '.' + chapter);
    }
  }
  const corrections = editorial ? [] : evidence.alreadyIntegrated;
  for (const row of corrections) {
    const [book, chapter] = row.id.split('.');
    const code = sourceBookCodes.get(book === 'Job' ? 'Jó' : book);
    if (code && original.verses[row.id]) chaptersToVerify.add(code + '.' + chapter);
  }
  const { chapters, sha256 } = readFigueiredoChapters(epub, chaptersToVerify);
  assert.equal(sha256, revision.epub_sha256, 'EPUB diferente do usado na entrega.');
  const corrected = [];
  const correctionsHeld = [];
  for (const row of corrections) {
    const proof = scanEvidence(row);
    const [book, chapter, verse] = row.id.split('.');
    const code = sourceBookCodes.get(book === 'Job' ? 'Jó' : book);
    if (!proof || !row.conferido || suspiciousVerse(row.conferido) ||
        original.verses[row.id] !== row.texto_no_app_hoje ||
        chapters[code + '.' + chapter]?.[verse] !== normalized(row.texto_no_app_hoje)) {
      if (original.verses[row.id] !== row.conferido) correctionsHeld.push({ id: row.id, verdict: row.veredito, reference: row.imagem });
      continue;
    }
    original.verses[row.id] = row.conferido;
    (original.verseEvidence ??= {})[row.id] = proof;
    corrected.push({ id: row.id, before: row.texto_no_app_hoje, after: row.conferido, reference: proof.reference });
  }
  const imported = [];
  for (const { target, record, code, parsed, combined, numbering, notation, psalm = target.psalm, book, exam, fromSupplement, indexed } of prepared) {
    const cuts = exam.filter(({ parts }) => parts).map(({ id }) => ({ passage: id, status: 'conferido' }));
    const reading = { ...target, sourceId, paragraphs: [exam.map(({ id }) => id)] };
    if (cuts.length) reading.cuts = cuts;
    if (numbering) reading.numbering = numbering;
    if (notation) {
      reading.normalizedReference = notation;
      if (psalm) reading.psalm = psalm;
      delete reading.referenceStatus;
    }
    if (combined) {
      delete reading.referenceStatus;
      reading.paragraphs = combined.map((part) => exam.filter(({ chapter }) => Number(chapter) === part.psalmNumbers[0]).map(({ id }) => id));
      if (reading.paragraphs.flat().some((id, i) => id !== exam[i].id)) {
        held.push({ ...record, reason: 'ordem divergente no salmo composto' });
        continue;
      }
    }
    const ends = {};
    for (const { start, end } of parsed.ranges) {
      for (let chapter = start.chapter; chapter < end.chapter; chapter++) {
        const numbers = Object.keys(chapters[code + '.' + chapter] ?? {}).map(Number);
        if (numbers.length && numbers.every((value, i) => value === i + 1)) ends[book + '.' + chapter] = numbers.at(-1);
      }
    }
    const edition = { ...original, chapterEnds: ends };
    const matches = combined ? combinedPsalmMatches(reading, combined, edition) : passagesMatchReference(reading, parsed, edition, psalm?.vulgate);
    if (!matches) {
      held.push({ ...record, reason: 'o recorte não reproduz a sequência da referência' });
      continue;
    }
    const selected = [];
    let failure;
    for (const { id, chapter, number, text, parts, full, whole, reunited } of exam) {
      const fail = (reason) => { failure = { ...record, complement: fromSupplement, verse: id, reason }; };
      const verse = chapters[code + '.' + chapter]?.[number];
      if (!verse) { fail('versículo ausente no EPUB da edição'); break; }
      const digit = digital.get(whole);
      if (digit) {
        const matchesWitness = full.texto === digit.antes || full.texto === digit.depois;
        const indivisible = !parts || reunited;
        const exact = indivisible ? text === digit.antes || text === digit.depois : digit.depois.includes(text);
        if (digit.erro_do_impresso || digit.antes !== verse || !matchesWitness || !exact ||
            suspiciousVerse(digit.depois)) {
          fail('correção digital não coincide literalmente com o EPUB, a prova ou o recorte');
          break;
        }
        const value = indivisible ? digit.depois : text;
        if (Object.hasOwn(original.verses, id) && original.verses[id] !== value) {
          fail('correção digital conflita com texto já integrado');
          break;
        }
        selected.push({ id, value, proof: digit.proof, digit: digit.id });
        continue;
      }
      const rawKey = [code, chapter, number].join('.');
      const needsProof = knownIssue(whole) || blocked.has(rawKey) ||
        normalized(full.texto) !== verse || full.prova;
      const scan = scans.get(whole);
      const scanned = scanEvidence(scan);
      const historic = historicalProof(whole, full, full.texto, comparison);
      let proof = null;
      if (scanned && scan.conferido === full.texto && normalized(scan.antes_no_epub) === verse) proof = scanned;
      else if (historic) proof = historic;
      else if (code === 'ps' && !explicitMaterial.has(rawKey) && !knownIssue(whole) &&
          printedPsalmTitle(full.texto, scan) && normalized(scan.antes_no_epub) === verse) {
        proof = scanEvidence(scan, true);
      }
      else if (needsProof && !full.prova && !knownIssue(whole) && !material.has(rawKey) &&
          scan?.antes_no_epub && normalized(scan.antes_no_epub) === verse && normalized(full.texto) === verse) {
        proof = scanEvidence(scan, true);
      }
      if (!proof && original.verseEvidence?.[whole] && original.verses[whole] === full.texto) proof = original.verseEvidence[whole];
      const alreadyApproved = !full.prova && !knownIssue(whole) && !material.has(rawKey) &&
        approvedPassages.has(whole) && original.verses[whole] === verse && normalized(full.texto) === verse;
      const graphic = !full.prova && !knownIssue(whole) && !signals.has(whole) &&
        normalized(full.texto) === verse && keepsGraphicMarks(graphics.get(whole), verse, issues.get(rawKey));
      if (needsProof && !proof && !alreadyApproved && !graphic) {
        fail(full.prova ? 'cotejo de outra edição insuficiente' : material.has(rawKey) || knownIssue(whole)
          ? 'achado material ou referência editorial sem cotejo suficiente' : normalized(full.texto) !== verse
            ? 'transcrição difere do EPUB sem página de correção correspondente' : 'achado leve sem confirmação adicional');
        break;
      }
      const wholeText = proof ? full.texto : verse;
      if (reunited && normalized(text) !== normalized(wholeText)) { fail('os incisos reunidos não reproduzem o versículo'); break; }
      if (parts && !normalized(wholeText).includes(normalized(text))) { fail('o fragmento não corresponde à edição comprovada'); break; }
      if ((!parts && !proof && normalized(text) !== verse) || (!parts && proof && text !== wholeText && text !== verse)) {
        fail('o candidato e a edição comprovada divergem');
        break;
      }
      const value = parts ? text : wholeText;
      if (Object.hasOwn(original.verses, id) && original.verses[id] !== value) { fail('a edição armazenada já usa outro texto'); break; }
      selected.push({ id, value, proof, graphic });
    }
    if (selected.length !== exam.length) {
      held.push(failure);
      continue;
    }
    for (const { id, value, proof } of selected) {
      original.verses[id] = value;
      if (proof) (original.verseEvidence ??= {})[id] ??= proof;
    }
    Object.assign(original.chapterEnds ??= {}, ends);
    if (combined || notation) delete target.referenceStatus;
    Object.assign(target, reading);
    const corrections = [...new Set(selected.flatMap(({ digit }) => digit ? [digit] : []))];
    const graphicMarks = selected.filter(({ graphic }) => graphic).map(({ id }) => id);
    imported.push({ ...record, complement: fromSupplement, ...(numbering ? { numbering } : {}),
      ...(corrections.length ? { corrections } : {}),
      ...(graphicMarks.length ? { graphicMarks } : {}),
      ...(indexed?.size ? { cutEvidence: Object.fromEntries(indexed) } : {}) });
  }
  const counts = { completa: 0, parcial: 0, referencias: 0 };
  const alternatives = { forms: 0, completeForms: 0, options: 0, withText: 0, continuations: 0, completeContinuations: 0, completeDays: 0 };
  for (const day of base.days) {
    const { forms } = resolveDay(day, base.sources);
    counts[forms[0].completeness]++;
    alternatives.forms += forms.length - 1;
    alternatives.completeForms += forms.slice(1).filter(({ completeness }) => completeness === 'completa').length;
    const variants = forms.flatMap((form) => form.readings.flatMap(({ relatedReferences }) => relatedReferences ?? []));
    const options = variants.filter(({ label }) => label !== 'Continuação');
    const continuations = variants.filter(({ label }) => label === 'Continuação');
    alternatives.options += options.length;
    alternatives.withText += options.filter(({ text }) => text?.paragraphs?.length).length;
    alternatives.continuations += continuations.length;
    alternatives.completeContinuations += continuations.filter(({ text }) => text?.paragraphs?.length).length;
    if (forms.every(({ completeness }) => completeness === 'completa') && variants.every(({ text }) => text?.paragraphs?.length)) {
      alternatives.completeDays++;
    }
  }
  return { initial, ...validateForBundle(base, base.coverage), sha256, counts, alternatives, imported, held, corrected, correctionsHeld, relatedHeld,
    editorialSignals: signals.size,
    ...(digitalReport ? { digitization: { ...digitalReport, rejected: digitization.rejected,
      available: digital.size, excluded: digitization.blocked.size } } : {}),
    complementVariantsPending: [...complementVariantsPending, ...held.filter((entry) => entry.variant && entry.complement)] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, complement, epub, olderReview, lotReview, printReview, facsimilePath, ...flags] = process.argv.slice(2);
  const take = (flag) => {
    const index = flags.indexOf(flag);
    if (index < 0) return undefined;
    const [, value] = flags.splice(index, 2);
    assert.ok(value && !value.startsWith('--'), 'Arquivo obrigatório em ' + flag);
    return value;
  };
  const checklist = take('--checklist');
  const capturePath = take('--cnbb-captures');
  const graphicPath = take('--graphics');
  const numberingPath = take('--numbering-map');
  const regionalPath = take('--regional-selections');
  const digitalFolder = take('--digitization');
  const editorial = checklist ? read(checklist) : undefined;
  assert.ok(!digitalFolder || editorial, 'Correções de digitalização precisam da lista de sinais.');
  if (editorial !== undefined) assert.ok(Array.isArray(editorial) && editorial.length > 0 &&
    editorial.every(({ id, tipos }) => verseKey.test(id.replace(/^Jó\./, 'Job.')) && Array.isArray(tipos) && tipos.length > 0),
    'Lista editorial de sinais inválida.');
  assert.ok(folder && complement && epub && olderReview && lotReview && printReview && facsimilePath && flags.every((flag) => flag === '--write' || flag === '--natal'),
    'Uso: node tools/liturgy/merge-liturgy-revision-2.mjs REVISAO COMPLEMENTO EPUB REVISAO_ANTERIOR ACHADOS_LOTE2 CONFERIR_NO_IMPRESSO FACSIMILE [--checklist SINAIS] [--digitization PASTA] [--cnbb-captures CAPTURAS] [--graphics MAPA] [--numbering-map MAPA] [--regional-selections MAPA] [--natal] [--write]');
  const path = new URL('../../src/liturgy/data.json', import.meta.url);
  const catalog = read(path);
  const reviews = [...read(olderReview).filter(({ bloqueia, classe }) => bloqueia || classe === 'sobra'),
    ...read(lotReview), ...read(printReview).versiculos.map((row) => ({ ...row, bloqueia: true, fromPrint: true }))];
  assert.ok(reviews.length && reviews.every(({ codigo, capitulo, versiculo }) =>
    codigo && Number.isInteger(capitulo) && Number.isInteger(versiculo)), 'Mapa de revisão inválido.');
  const facsimiles = read(facsimilePath);
  const evidence = {
    editorial,
    brazilianReferences: read(resolve(folder, 'fontes/referencias_brasileiras.json')).itens,
    cnbbCaptures: capturePath ? read(capturePath) : undefined,
    graphics: graphicPath ? read(graphicPath) : undefined,
    numberingMap: numberingPath ? read(numberingPath) : undefined,
    regionalSelections: regionalPath ? read(regionalPath) : undefined,
    digitization: digitalFolder ? readDigitization(digitalFolder, facsimiles) : undefined,
    alreadyIntegrated: read(resolve(folder, 'app/correcoes_textos_ja_integrados.json')),
    facsimiles,
    notation: read(resolve(folder, 'app/referencias_rejeitadas_pelo_app.json')),
    otherEditions: read(resolve(folder, 'fontes/outras_edicoes.json')).itens,
    catholicEditions: read(resolve(complement, 'confirmacao_edicoes_catolicas.json')).itens,
  };
  const report = mergeRevision2(catalog, read(resolve(folder, 'app/acervo_candidato_sem_correcoes.json')),
    read(resolve(folder, 'pacote_liturgia_2027.json')), read(resolve(complement, 'leituras_resolvidas.json')), epub, reviews, evidence, flags.includes('--natal'));
  if (flags.includes('--write')) {
    const { days, ...header } = catalog;
    writeCatalog(path, header, days.map((day) => '    ' + JSON.stringify(day)), 'days', ['[', ']']);
  }
  console.log(JSON.stringify(report, null, 2));
}
