import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCurrentCalendarPackage } from '../../src/breviario/currentCalendar.ts';
import { parseReference, passagesMatchReference } from '../../src/liturgy/catalog.ts';
import { reading, writeCatalog } from './adapt-antigravity-2027.mjs';
import { writeCurrentCalendar } from './integrate-cnbb-2027.mjs';
import { validateForBundle } from './validate.mjs';

const cnbb = 'https://liturgiadiaria.edicoescnbb.com.br/';
const directCorrections = new Set(['outra_leitura', 'sigla_errada_Jo_no_lugar_de_Jó', 'versiculos']);

function locate(form, entry, reference) {
  const readings = form.readings.filter(({ kind }) => kind === 'reading');
  const target = {
    primeira_leitura: readings[0],
    segunda_leitura: readings[1],
    salmo: form.readings.find(({ kind }) => kind === 'psalm'),
    evangelho: form.readings.find(({ kind }) => kind === 'gospel'),
  }[entry.papel];
  assert.ok(target && (!reference || target.reference === reference),
    entry.data + ' · leitura de origem diferente: ' + (reference ?? entry.papel));
  return target;
}

function withReference(target, reference, sources) {
  const revised = { ...reading(target.kind, target.title, reference), referenceSource: cnbb };
  const source = sources.find(({ id }) => id === target.sourceId);
  const chapter = revised.psalm && source ? revised.psalm[source.psalmNumbering] : undefined;
  if (source && !target.numbering && passagesMatchReference(target, parseReference(reference), source, chapter)) {
    revised.sourceId = target.sourceId;
    revised.paragraphs = target.paragraphs;
    if (target.cuts) revised.cuts = target.cuts;
  }
  return revised;
}

function addVariant(target, reference, label) {
  assert.notEqual(target.reference, reference);
  if (target.relatedReferences?.some((option) => option.reference === reference)) return;
  const { kind: _kind, title: _title, ...parts } = reading(target.kind, target.title, reference);
  target.relatedReferences = [...target.relatedReferences ?? [], { label, ...parts, referenceSource: cnbb }];
}

export function integrateSantoral2027(liturgy, calendar, delivery) {
  validateForBundle(liturgy, liturgy.coverage);
  assert.equal(delivery.fontes.find(({ id }) => id === 'cnbb_app')?.url, cnbb);
  assert.equal(liturgy.days.length, 364);
  const work = structuredClone(liturgy);
  const days = new Map(work.days.map((day) => [day.date, day]));
  const calendarDays = structuredClone(calendar.days);
  const corrected = [];
  const addedOptions = [];
  const alternativeComparisons = new Map();
  const retained = [];
  const detached = [];

  for (const entry of delivery.divergencias_de_referencia) {
    const day = days.get(entry.data);
    const form = day?.forms.find(({ id }) => id === entry.formulario);
    assert.ok(form, entry.data + ' · formulário original ausente');
    if (directCorrections.has(entry.tipo)) {
      const previous = locate(form, entry, entry.no_acervo);
      assert.ok(!previous.relatedReferences?.length && !previous.response, entry.data + ' · conferir opções do texto substituído');
      const next = withReference(previous, entry.na_cnbb, work.sources);
      form.readings[form.readings.indexOf(previous)] = next;
      if (previous.sourceId && !next.sourceId) detached.push({ date: day.date, reference: previous.reference, newReference: next.reference });
      corrected.push(entry);
    } else if (entry.tipo === 'opcao_so_na_cnbb') {
      const target = locate(form, entry);
      const brief = entry.data === '2027-03-21' && entry.papel === 'evangelho';
      addVariant(target, entry.na_cnbb, brief ? 'Forma breve' : 'Alternativa');
      addedOptions.push(entry);
    } else if (entry.tipo === 'outra_opcao_tambem_dada_pela_aelf') {
      const group = alternativeComparisons.get(form) ?? { day, entries: [] };
      group.entries.push(entry);
      alternativeComparisons.set(form, group);
    } else {
      assert.ok(['somente_incisos', 'opcao_so_no_acervo'].includes(entry.tipo), entry.tipo);
      retained.push(entry);
    }
  }

  const alternativeForms = [];
  for (const [form, { day, entries }] of alternativeComparisons) {
    if (entries.length === 1) {
      const entry = entries[0];
      addVariant(locate(form, entry, entry.no_acervo), entry.na_cnbb, 'Alternativa');
    } else {
      assert.ok(!day.forms.some(({ id }) => id === 'forma-alternativa'), day.date);
      const replacements = new Map(entries.map((entry) => [
        locate(form, entry, entry.no_acervo), entry.na_cnbb,
      ]));
      assert.equal(replacements.size, entries.length, day.date);
      day.forms.push({
        id: 'forma-alternativa',
        name: 'Forma alternativa',
        referenceSource: cnbb,
        readings: form.readings.map((item) => replacements.has(item)
          ? withReference(item, replacements.get(item), work.sources)
          : structuredClone(item)),
      });
      alternativeForms.push(day.date);
    }
    addedOptions.push(...entries);
  }

  const santoral = { confirmed: [], updated: [] };
  const knownSaintDates = new Set();
  for (const entry of delivery.santoral) {
    const day = days.get(entry.data);
    const current = calendarDays[entry.data];
    assert.ok(day && current && !knownSaintDates.has(entry.data), entry.data);
    knownSaintDates.add(entry.data);
    const rank = entry.grau_no_app_cnbb === 'Festa' && entry.grau_concluido === 'festa' ? 'festa'
      : entry.grau_no_app_cnbb === 'Memória' && entry.grau_no_calendario_geral === 'memoria_obrigatoria' ? 'memoria'
      : null;
    assert.ok(rank, entry.data + ' · grau brasileiro sem correspondência verificada');
    if (entry.origem === 'entre_as_49') {
      assert.equal(current.principal.rank.value, rank, entry.data);
      const title = current.principal.title.value;
      assert.ok(title === entry.celebracao ||
        (entry.data === '2026-12-14' && title + ' da Igreja' === entry.celebracao), entry.data);
      santoral.confirmed.push({ date: entry.data, readings: entry.leituras_no_app });
      continue;
    }
    assert.equal(entry.origem, 'datas_antigas');
    const confirmed = (value) => ({ value, status: 'conferido', sourceId: 'cnbb-piloto' });
    assert.ok(!current.principal.rank.value || current.principal.rank.value === 'feria', entry.data);
    const colors = { value: null, status: 'nao_confirmado' };
    calendarDays[entry.data] = {
      ...current,
      principal: { ...current.principal, title: confirmed(entry.celebracao), rank: confirmed(rank), colors },
    };
    day.title = entry.celebracao;
    day.rank = entry.grau_no_app_cnbb;
    day.color = null;
    if (rank === 'festa') {
      assert.equal(corrected.filter((change) => change.data === entry.data).length, 3, entry.data);
      day.forms[0].name = 'Leituras da festa';
      day.forms[0].referenceSource = cnbb;
    } else {
      assert.equal(entry.leituras_no_app, 'as_mesmas_da_feria', entry.data);
    }
    santoral.updated.push({ date: entry.data, title: entry.celebracao, rank, readings: entry.leituras_no_app });
  }

  assert.equal(corrected.length + addedOptions.length + retained.length, delivery.divergencias_de_referencia.length);
  const result = validateForBundle(work, work.coverage);
  const calendarResult = { ...calendar, packageVersion: 'br-2027-cnbb-santoral-1', days: calendarDays };
  const calendarCheck = validateCurrentCalendarPackage(calendarResult);
  assert.ok(calendarCheck.ok, 'Calendário inválido: ' + calendarCheck.reason);
  return {
    liturgy: work,
    calendar: calendarResult,
    audit: {
      ...result, corrected, addedOptions, alternativeForms, detached, retained, santoral,
      sourceAnomalies: delivery.anomalias_na_fonte,
    },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [input, ...flags] = process.argv.slice(2);
  assert.ok(input && (flags.length === 0 || flags.length === 1 && flags[0] === '--write'),
    'Uso: node tools/liturgy/integrate-santoral-2027.mjs LOTE [--write]');
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const liturgyPath = new URL('../../src/liturgy/data.json', import.meta.url);
  const calendarPath = new URL('../../src/breviario/current-calendar-data.json', import.meta.url);
  const raw = readFileSync(liturgyPath, 'utf8');
  const delivery = read(input);
  const digest = (text) => createHash('sha256').update(text).digest('hex');
  assert.ok([digest(raw), digest(raw.replace(/\r\n/g, '\n'))].includes(delivery.entradas.acervo_do_app_sha256),
    'O lote foi conferido em outro snapshot da Liturgia; não sobrescreva as referências atuais.');
  const { liturgy, calendar, audit } = integrateSantoral2027(JSON.parse(raw), read(calendarPath).brisaCurrentCalendar, delivery);
  if (flags.includes('--write')) {
    const { days, ...header } = liturgy;
    writeCatalog(liturgyPath, header, days.map((day) => '    ' + JSON.stringify(day)), 'days', ['[', ']']);
    writeCurrentCalendar(calendarPath, calendar);
  }
  console.log(JSON.stringify(audit, null, 2));
}
