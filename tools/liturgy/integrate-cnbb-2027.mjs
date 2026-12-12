import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCurrentCalendarPackage } from '../../src/breviario/currentCalendar.ts';
import { hebrewPsalms, parseReference } from '../../src/liturgy/catalog.ts';
import { colors, displayTitle, rankLabels, reading, seasons, writeCatalog } from './adapt-antigravity-2027.mjs';
import { validateForBundle } from './validate.mjs';

const cnbbUrl = 'https://liturgiadiaria.edicoescnbb.com.br/';
const sourceId = 'cnbb-piloto';
const roles = {
  primeira_leitura: ['reading', 'Primeira leitura'],
  salmo: ['psalm', 'Salmo responsorial'],
  segunda_leitura: ['reading', 'Segunda leitura'],
  evangelho: ['gospel', 'Evangelho'],
};
const rankFromHeader = {
  'Memória': 'memoria',
  'Memória facultativa': 'memoria_facultativa',
  'Festa': 'festa',
  'Solenidade': 'solenidade',
};
const colorsFromCalendar = {
  branco: 'white', vermelho: 'red', verde: 'green', roxo: 'violet', rosa: 'rose', preto: 'black', dourado: 'gold',
};
const dateRange = /^20\d\d-\d\d-\d\d$/;

function makeReading(item, kind, title, date, issues) {
  const parsed = parseReference(item.referencia);
  const psalm = parsed?.psalmNumbers;
  const reason = item.status === 'cnbb_formato_a_revisar' ? 'formato em revisão na entrega'
    : !parsed ? 'recorte não representado no leitor'
    : psalm && !hebrewPsalms(psalm[0]).includes(psalm[1] ?? psalm[0]) ? 'numeração do salmo divergente'
    : null;
  const result = reason
    ? { kind, title, reference: item.referencia, referenceStatus: 'a_conferir' }
    : reading(kind, title, item.referencia);
  if (reason) issues.push({ date, reference: item.referencia, reason });
  if (item.refrao) result.response = item.refrao;
  return result;
}

function formReadings(references, date, issues) {
  const readings = [];
  for (const [role, [kind, title]] of Object.entries(roles)) {
    const options = references.filter(({ papel }) => papel === role);
    if (!options.length) continue;
    const unique = [...new Map(options.map((item) => [item.referencia, item])).values()];
    const selected = unique.find(({ variante }) => variante === 'longa') ?? unique[0];
    assert.notEqual(selected.variante, 'breve', date + ' · forma longa ausente');
    const principal = makeReading(selected, kind, selected.variante === 'longa' ? title + ' (forma longa)' : title, date, issues);
    const related = unique.filter((item) => item !== selected).map((item) => {
      const { kind: _kind, title: _title, ...parts } = makeReading(item, kind, title, date, issues);
      return { ...parts, label: item.variante === 'breve' ? 'Forma breve' : 'Alternativa' };
    });
    if (related.length) principal.relatedReferences = related;
    readings.push(principal);
  }
  return readings;
}

function verifyReferenceCapture(item, lines, references, date) {
  const literal = item.correcao_tipografica ?? item.referencia;
  const exact = lines.find((line) => line.includes(literal));
  if (exact) return { response: !item.refrao || exact.includes(item.refrao) };
  if (item.variante === 'breve') {
    const long = references.find(({ papel, variante }) => papel === item.papel && variante === 'longa');
    const prefix = long?.referencia.split(' ')[0] + ' ';
    if (long && literal.startsWith(prefix) &&
        lines.includes(long.referencia + ' ou mais breve ' + literal.slice(prefix.length))) return { response: true };
  }
  throw new Error(date + ' · citação ausente na captura da CNBB: ' + literal);
}

function buildForms(day, lines, issues) {
  const { data: date } = day;
  const referencias = day.referencias.map((item) => {
    assert.ok(roles[item.papel] && ['confirmada_cnbb', 'confirmada_cnbb_e_aelf', 'cnbb_formato_a_revisar'].includes(item.status), date);
    assert.ok(!item.variante || ['longa', 'breve', 'alternativa'].includes(item.variante), date);
    const { response } = verifyReferenceCapture(item, lines, day.referencias, date);
    if (response) return item;
    issues.push({ date, reference: item.referencia, response: item.refrao, reason: 'refrão ausente da captura' });
    return { ...item, refrao: undefined };
  });
  const formName = day.notas_da_fonte?.includes('Missa da manhã') ? 'Missa da manhã'
    : day.leituras_proprias ? 'Leituras próprias'
    : 'Referências do dia';
  if (formName === 'Missa da manhã') assert.ok(lines.includes(formName), date);
  if (day.leituras_proprias) assert.ok(lines.includes('Leituras (próprias):'), date);
  const forms = [{ id: 'dia', name: formName, referenceSource: cnbbUrl, readings: formReadings(referencias, date, issues) }];
  if (day.leituras_facultativas_da_semana) {
    assert.equal(day.leituras_facultativas_da_semana.length, 3, date);
    assert.ok(lines.includes('Ou facultativas (em algum dia desta semana):'), date);
    const items = day.leituras_facultativas_da_semana.map((literal, index) => {
      assert.ok(lines.includes(literal), date + ' · leitura facultativa ausente na captura');
      const [, referencia, refrao] = /^(.+?)(?: \((R\.? .+)\))?$/.exec(literal);
      return { referencia, refrao, papel: ['primeira_leitura', 'salmo', 'evangelho'][index] };
    });
    forms.push({
      id: 'facultativas-da-semana', name: 'Facultativas da semana', referenceSource: cnbbUrl,
      readings: formReadings(items, date, issues),
    });
  }
  return forms;
}

function calendarFields(day, input, previous) {
  const [baseRank] = rankLabels[input.grau];
  const titleAndRank = /^(.*), (Memória facultativa|Memória|Festa|Solenidade)(?:, Ano [ABC])?$/.exec(day.cabecalho_na_cnbb[0]);
  const principal = { ...previous };
  if (titleAndRank) {
    const [, title, label] = titleAndRank;
    const rank = rankFromHeader[label];
    const confirmed = (value) => ({ value, status: 'conferido', sourceId });
    if (principal.title.status !== 'conferido') principal.title = confirmed(title);
    if (principal.rank.status !== 'conferido') principal.rank = confirmed(rank);
    // As capturas identificam a celebração, mas não trazem sua cor litúrgica.
    if (baseRank === 'feria' && principal.colors.status === 'derivado') principal.colors = { value: null, status: 'nao_confirmado' };
  } else if (baseRank === 'feria' && /^(?:\d+ª Semana\b|Tempo do Natal\b|depois das Cinzas$|Semana Santa$)/i.test(day.cabecalho_na_cnbb[0])) {
    const derived = (value) => ({ value, status: 'derivado', sourceId: 'br-regras-2027', note: 'Temporal brasileiro calculado e confrontado com o cabeçalho das leituras do dia.' });
    if (!principal.title.value) principal.title = derived(displayTitle(input.celebracao));
    if (!principal.rank.value) principal.rank = derived('feria');
    if (!principal.colors.value) principal.colors = derived([input.cor_liturgica]);
  }
  return principal;
}

function allReferences(forms) {
  return forms.flatMap(({ readings }) => readings.flatMap(({ reference, relatedReferences }) =>
    [reference, ...(relatedReferences ?? []).map((option) => option.reference)]));
}

export function integrateCnbb2027(liturgy, calendar, base, lot, captures) {
  assert.equal(base.ano_liturgico, 2027);
  assert.equal(lot.fontes.find(({ id }) => id === 'cnbb')?.url, cnbbUrl);
  assert.ok(lot.dias.length && Object.keys(captures).length === lot.dias.length);
  const days = new Map(liturgy.days.map((day) => [day.date, day]));
  const baseDays = new Map(base.dias.map((day) => [day.data, day]));
  const calendarDays = { ...calendar.days };
  const newDays = [];
  const oldDays = [];
  const calendarUpdates = [];
  const unresolvedReferences = [];
  const referenceDifferences = [];
  const seen = new Set();
  for (const day of lot.dias) {
    const { data: date } = day;
    const input = baseDays.get(date);
    const current = calendarDays[date];
    const lines = captures[date];
    assert.ok(dateRange.test(date) && input && current && !seen.has(date) && Array.isArray(lines), date);
    assert.ok(day.cabecalho_na_cnbb.every((heading) => lines.includes(heading)), date + ' · cabeçalho diferente da captura');
    seen.add(date);
    const forms = buildForms(day, lines, unresolvedReferences);
    const principal = calendarFields(day, input, current.principal);
    if (JSON.stringify(principal) !== JSON.stringify(current.principal)) {
      calendarDays[date] = { ...current, principal };
      calendarUpdates.push({ date, before: current.principal, after: principal });
    }
    const old = days.get(date);
    if (old) {
      const fromBundle = allReferences(old.forms);
      const fromCnbb = allReferences(forms);
      oldDays.push({ date, onlyInBundle: fromBundle.filter((ref) => !fromCnbb.includes(ref)),
        onlyInCnbb: fromCnbb.filter((ref) => !fromBundle.includes(ref)) });
    } else {
      const [, season] = seasons[input.tempo_liturgico];
      const sourceRank = Object.keys(rankFromHeader).find((label) => rankFromHeader[label] === principal.rank.value);
      const [, baseRank] = rankLabels[input.grau];
      const principalColor = principal.colors.value?.[0];
      days.set(date, {
        date,
        title: principal.title.value ?? displayTitle(input.celebracao),
        rank: sourceRank ?? baseRank,
        color: principalColor ? colorsFromCalendar[principalColor] : principal.rank.value ? null : colors[input.cor_liturgica],
        season,
        forms,
      });
      newDays.push(date);
    }
    for (const item of day.referencias) {
      if (item.status === 'confirmada_cnbb' || item.correcao_tipografica) referenceDifferences.push({
        date, role: item.papel, variant: item.variante, cnbb: item.referencia,
        aelf: item.aelf_difere ?? null, aelfDate: day.data_consultada_na_aelf, original: item.correcao_tipografica,
      });
    }
  }
  const result = {
    ...liturgy,
    calendarCredit: 'Referências das Edições CNBB para o lote novo. As datas anteriores conservam a procedência de cada formulário. A edição bíblica recebe crédito próprio.',
    days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
  const fullCoverage = result.days.length === baseDays.size;
  if (fullCoverage) delete result.partialCoverage;
  const summary = validateForBundle(result, fullCoverage ? result.coverage : null);
  const calendarResult = { ...calendar, packageVersion: 'br-2027-cnbb-referencias-1', days: calendarDays };
  const calendarCheck = validateCurrentCalendarPackage(calendarResult);
  assert.ok(calendarCheck.ok, 'Calendário brasileiro inválido: ' + calendarCheck.reason);
  return {
    liturgy: result,
    calendar: calendarResult,
    audit: {
      ...summary, noReferences: baseDays.size - summary.days, newDays, oldDays,
      calendarUpdates, unresolvedReferences, referenceDifferences, calendarDifferences: lot.avisos_sobre_o_calendario,
    },
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [lotPath, capturesPath, basePath, ...options] = process.argv.slice(2);
  assert.ok(lotPath && capturesPath && basePath && (options.length === 0 || String(options) === '--write'),
    'Uso: node tools/liturgy/integrate-cnbb-2027.mjs LOTE CAPTURAS BASE_ANTIGRAVITY [--write]');
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const liturgyPath = new URL('../../src/liturgy/data.json', import.meta.url);
  const calendarPath = new URL('../../src/breviario/current-calendar-data.json', import.meta.url);
  const integrated = integrateCnbb2027(read(liturgyPath), read(calendarPath).brisaCurrentCalendar,
    read(basePath), read(lotPath), read(capturesPath));
  if (options.includes('--write')) {
    const { days, ...envelope } = integrated.liturgy;
    writeCatalog(liturgyPath, envelope, days.map((day) => '    ' + JSON.stringify(day)), 'days', ['[', ']']);
    writeCurrentCalendar(calendarPath, integrated.calendar);
  }
  console.log(JSON.stringify(integrated.audit, null, 2));
}

export function writeCurrentCalendar(path, calendar) {
  const { days: calendarDays, ...header } = calendar;
  const formatted = JSON.stringify(header, null, 2).split('\n').slice(1, -1).map((line) => '  ' + line).join('\n');
  const entries = Object.entries(calendarDays).map(([date, day]) => '      ' + JSON.stringify(date) + ': ' + JSON.stringify(day));
  writeFileSync(path, '{\n  "brisaCurrentCalendar": {\n' + formatted +
    ',\n    "days": {\n' + entries.join(',\n') + '\n    }\n  }\n}\n');
}
