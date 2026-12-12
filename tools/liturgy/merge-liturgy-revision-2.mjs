import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { combinedPsalmMatches, parseCombinedPsalm, parseReference, passagesMatchReference, resolveDay, sourceCanBeShown, verseKey } from '../../src/liturgy/catalog.ts';
import { writeCatalog } from './adapt-antigravity-2027.mjs';
import { knownIssue, readFigueiredoChapters, sourceBookCodes, suspiciousVerse } from './figueiredo-epub.mjs';
import { validateForBundle } from './validate.mjs';

const sourceId = 'figueiredo-scriptura-1950';
const cnbb = 'https://liturgiadiaria.edicoescnbb.com.br/';
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const acceptedStates = new Set(['pronto', 'pronto_com_recorte']);
const confirmed = new Set(['confirmada_cnbb', 'confirmada_cnbb_e_aelf', 'fonte_cnbb_no_app', 'conferida_neste_bloco']);
const normalized = (s) => s.replace(/\s+/gu, ' ').trim();

function proofFor(parts, witness, fromSupplement) {
  const cuts = witness.recortes ?? [];
  if (!parts.length) return !cuts.length;
  if (cuts.length !== parts.length || !cuts.every((cut) => cut.confianca === 'alta' && cut.prova?.trim())) return false;
  if (fromSupplement) {
    const norm = witness.confirmacao_normativa;
    return Boolean(norm?.norma_romana?.local.includes('OLM1981') &&
      /^https:\/\/espacoliturgicocnbb\.com\.br\//.test(norm.confirmacao_brasileira?.local ?? ''));
  }
  return witness.conferencia_brasileira?.url === cnbb ||
    cuts.every(({ prova }) => /\b(?:CNBB|brasileir[oa])\b/iu.test(prova));
}

const imageReference = /^https:\/\/archive\.org\/details\/[^/]+\/page\/n\d+$/;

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
    if (second?.resultado !== 'confirma' || !imageReference.test(second.url_pagina) || !second.ponto_decisivo?.trim()) return null;
  }
  return { edition: proof.edicao.length <= 200 ? proof.edicao : proof.edicao.slice(0, 196) + '…',
    credit: 'Cotejo com Figueiredo, ' + proof.ano + ' (' + proof.local_editora + '). ' + proof.credito,
    reference: proof.url };
}

export function mergeRevision2(base, candidate, revision, complement, epub, reviews, evidence) {
  const blocked = new Set(reviews.map(({ codigo, capitulo, versiculo }) => [codigo, capitulo, versiculo].join('.')));
  const material = new Set(reviews.filter(({ bloqueia, classe }) => bloqueia || classe === 'sobra')
    .map(({ codigo, capitulo, versiculo }) => [codigo, capitulo, versiculo].join('.')));
  const scans = new Map(evidence.facsimiles.map((row) => [row.id, row]));
  const comparison = {
    alternate: new Map(evidence.otherEditions.map((row) => [row.id, row])),
    catholic: new Map(evidence.catholicEditions.map((row) => [row.id, row])),
  };
  const initial = validateForBundle(base, base.coverage);
  assert.deepEqual(candidate.coverage, base.coverage);
  const original = base.sources.find(({ id }) => id === sourceId);
  const proposed = candidate.sources.find(({ id }) => id === sourceId);
  assert.ok(original && proposed && sourceCanBeShown(original));
  assert.equal(proposed.edition, original.edition);
  assert.equal(proposed.credit, original.credit);
  const index = (date, form, position) => [date, form, position].join('/');
  const listing = new Map();
  for (const day of revision.dias) {
    for (const form of day.formularios) {
      for (const witness of form.leituras) {
        if (witness.variante) continue;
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
        if ((target.referenceStatus && !combined) || !witness || !acceptedStates.has(witness.estado) || witness.pendencias?.length) {
          omit('referência ou evidência pendente');
          continue;
        }
        if (item.kind !== target.kind || witness.tipo !== target.kind || witness.referencia !== target.reference ||
            item.reference !== target.reference || (witness.referencia_adotada && witness.referencia_adotada !== target.reference) ||
            (!confirmed.has(witness.conferencia_da_referencia) && !addedEvidence &&
              !(witness.conferencia_brasileira?.url === cnbb && witness.conferencia_brasileira.opcoes_br?.includes(target.reference)))) {
          omit('referência, papel ou formulário diverge do acervo');
          continue;
        }
        const parsed = combined?.[0] ?? parseReference(target.reference);
        const code = witness.codigo_epub;
        if (!parsed || !code || ['Tb'].includes(parsed.book) || (parsed.book === 'Est' && parsed.ranges.some(r => r.start.chapter === 4)) ||
            sourceBookCodes.get(parsed.book) !== code || item.numbering ||
            witness.versiculos?.some(({ id }) => id === 'Gn.50.22')) {
          omit('livro, recensão ou numeração exige conferência');
          continue;
        }
        const book = original.books?.[parsed.book] ?? parsed.book;
        const fragments = new Map((witness.recortes ?? []).map((cut) => [cut.id + cut.incisos, cut]));
        const raw = new Map((witness.versiculos ?? []).map((verse) => [verse.id, verse]));
        const ids = addedEvidence || combined
          ? [...raw.keys()].map((id) => [...fragments.keys()].find((slice) => fragments.get(slice).id === id) ?? id)
          : (item.paragraphs ?? []).flat();
        const idsWithCuts = ids.filter((id) => /[a-z]$/.test(id));
        if (!ids.length || !ids.every((id) => verseKey.test(id) && id.startsWith(book + '.')) ||
            new Set(ids).size !== ids.length || !proofFor(idsWithCuts, witness, Boolean(addedEvidence))) {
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
          return { id, chapter, number, whole, full, slice, parts, text };
        });
        if (exam.some(({ text, full, slice, parts, whole }) => !text || !full?.texto ||
            suspiciousVerse(text) || (parts && (slice?.texto !== text || slice.confianca !== 'alta')))) {
          omit('versículo depende de correção, outra edição ou revisão');
          continue;
        }
        prepared.push({ target, record, code, parsed, combined, book, exam, fromSupplement: Boolean(addedEvidence) });
      }
    }
  }

  const complementVariantsPending = [];
  for (const { data: date, formulario: form, indice, variante, leitura } of complement.filter((entry) => entry.variante)) {
    const record = { date, form, variant: variante, reference: leitura.referencia };
    const host = base.days.find((day) => day.date === date)?.forms.find(({ id }) => id === form)?.readings[indice];
    const target = host?.relatedReferences?.find(({ label, reference }) => label === variante && reference === leitura.referencia);
    const norm = leitura.confirmacao_normativa;
    const parsed = parseReference(leitura.referencia);
    if (!target || target.referenceStatus || host.kind !== leitura.tipo || !parsed ||
        !acceptedStates.has(leitura.estado) || leitura.pendencias?.length || leitura.recortes?.length ||
        parsed.ranges.some(({ start, end }) => start.parts || end.parts) ||
        !norm?.norma_romana?.local.includes('OLM1981') ||
        !/^https:\/\/(?:espacoliturgicocnbb\.com\.br|diocese-sjc\.org\.br)\//.test(norm.confirmacao_brasileira?.local ?? '') ||
        sourceBookCodes.get(parsed.book) !== leitura.codigo_epub || !leitura.versiculos?.length) {
      complementVariantsPending.push(record);
      continue;
    }
    if (target.paragraphs) continue;
    const book = original.books?.[parsed.book] ?? parsed.book;
    const exam = leitura.versiculos.map((full) => ({ id: full.id, whole: full.id, full,
      chapter: String(full.capitulo), number: String(full.versiculo), text: full.texto, parts: '' }));
    if (exam.some(({ id, text }) => !verseKey.test(id) || !id.startsWith(book + '.') || suspiciousVerse(text))) {
      complementVariantsPending.push(record);
      continue;
    }
    prepared.push({ target, record, code: leitura.codigo_epub, parsed, book, exam, fromSupplement: true });
  }

  const chaptersToVerify = new Set();
  for (const { code, parsed, exam } of prepared) {
    for (const { chapter } of exam) chaptersToVerify.add(code + '.' + chapter);
    for (const { start, end } of parsed.ranges) {
      for (let chapter = start.chapter; chapter < end.chapter; chapter++) chaptersToVerify.add(code + '.' + chapter);
    }
  }
  for (const row of evidence.alreadyIntegrated) {
    const [book, chapter] = row.id.split('.');
    const code = sourceBookCodes.get(book === 'Job' ? 'Jó' : book);
    if (code && original.verses[row.id]) chaptersToVerify.add(code + '.' + chapter);
  }
  const { chapters, sha256 } = readFigueiredoChapters(epub, chaptersToVerify);
  assert.equal(sha256, revision.epub_sha256, 'EPUB diferente do usado na entrega.');
  const corrected = [];
  const correctionsHeld = [];
  for (const row of evidence.alreadyIntegrated) {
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
  for (const { target, record, code, parsed, combined, book, exam, fromSupplement } of prepared) {
    const cuts = exam.filter(({ parts }) => parts).map(({ id }) => ({ passage: id, status: 'conferido' }));
    const reading = { ...target, sourceId, paragraphs: [exam.map(({ id }) => id)] };
    if (cuts.length) reading.cuts = cuts;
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
    const matches = combined ? combinedPsalmMatches(reading, combined, edition) : passagesMatchReference(reading, parsed, edition, target.psalm?.vulgate);
    if (!matches) {
      held.push({ ...record, reason: 'o recorte não reproduz a sequência da referência' });
      continue;
    }
    const selected = [];
    for (const { id, chapter, number, text, parts, full, whole } of exam) {
      const verse = chapters[code + '.' + chapter]?.[number];
      if (!verse) break;
      const rawKey = [code, chapter, number].join('.');
      const needsProof = knownIssue(whole) || blocked.has(rawKey) ||
        normalized(full.texto) !== verse || full.prova;
      const scan = scans.get(whole);
      const scanned = scanEvidence(scan);
      const historic = historicalProof(whole, full, full.texto, comparison);
      let proof = null;
      if (scanned && scan.conferido === full.texto && normalized(scan.antes_no_epub) === verse) proof = scanned;
      else if (historic) proof = historic;
      else if (needsProof && !full.prova && !knownIssue(whole) && !material.has(rawKey) &&
          scan?.antes_no_epub && normalized(scan.antes_no_epub) === verse && normalized(full.texto) === verse) {
        proof = scanEvidence(scan, true);
      }
      else if (original.verseEvidence?.[whole] && original.verses[whole] === full.texto) proof = original.verseEvidence[whole];
      if (needsProof && !proof) break;
      const wholeText = proof ? full.texto : verse;
      if (parts && !normalized(wholeText).includes(normalized(text))) break;
      if (!parts && !proof && normalized(text) !== verse) break;
      if (!parts && proof && text !== wholeText && text !== verse) break;
      const value = parts ? text : wholeText;
      if (Object.hasOwn(original.verses, id) && original.verses[id] !== value) break;
      selected.push({ id, value, proof });
    }
    if (selected.length !== exam.length) {
      held.push({ ...record, reason: 'texto difere do EPUB ou depende de cotejo do impresso' });
      continue;
    }
    for (const { id, value, proof } of selected) {
      original.verses[id] = value;
      if (proof) (original.verseEvidence ??= {})[id] = proof;
    }
    Object.assign(original.chapterEnds ??= {}, ends);
    if (combined) delete target.referenceStatus;
    Object.assign(target, reading);
    imported.push({ ...record, complement: fromSupplement });
  }
  const counts = { completa: 0, parcial: 0, referencias: 0 };
  for (const day of base.days) counts[resolveDay(day, base.sources).forms[0].completeness]++;
  return { initial, ...validateForBundle(base, base.coverage), sha256, counts, imported, held, corrected, correctionsHeld,
    complementVariantsPending: [...complementVariantsPending, ...held.filter((entry) => entry.variant)] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [folder, complement, epub, olderReview, lotReview, printReview, facsimilePath, ...flags] = process.argv.slice(2);
  assert.ok(folder && complement && epub && olderReview && lotReview && printReview && facsimilePath && (flags.length === 0 || flags.length === 1 && flags[0] === '--write'),
    'Uso: node tools/liturgy/merge-liturgy-revision-2.mjs REVISAO COMPLEMENTO EPUB REVISAO_ANTERIOR ACHADOS_LOTE2 CONFERIR_NO_IMPRESSO FACSIMILE [--write]');
  const path = new URL('../../src/liturgy/data.json', import.meta.url);
  const catalog = read(path);
  const reviews = [...read(olderReview).filter(({ bloqueia, classe }) => bloqueia || classe === 'sobra'),
    ...read(lotReview), ...read(printReview).versiculos.map((row) => ({ ...row, bloqueia: true }))];
  assert.ok(reviews.length && reviews.every(({ codigo, capitulo, versiculo }) =>
    codigo && Number.isInteger(capitulo) && Number.isInteger(versiculo)), 'Mapa de revisão inválido.');
  const evidence = {
    alreadyIntegrated: read(resolve(folder, 'app/correcoes_textos_ja_integrados.json')),
    facsimiles: read(facsimilePath),
    otherEditions: read(resolve(folder, 'fontes/outras_edicoes.json')).itens,
    catholicEditions: read(resolve(complement, 'confirmacao_edicoes_catolicas.json')).itens,
  };
  const report = mergeRevision2(catalog, read(resolve(folder, 'app/acervo_candidato_sem_correcoes.json')),
    read(resolve(folder, 'pacote_liturgia_2027.json')), read(resolve(complement, 'leituras_resolvidas.json')), epub, reviews, evidence);
  if (flags.includes('--write')) {
    const { days, ...header } = catalog;
    writeCatalog(path, header, days.map((day) => '    ' + JSON.stringify(day)), 'days', ['[', ']']);
  }
  console.log(JSON.stringify(report, null, 2));
}
