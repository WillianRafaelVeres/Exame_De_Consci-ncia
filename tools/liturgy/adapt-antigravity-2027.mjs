import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCurrentCalendarPackage } from '../../src/breviario/currentCalendar.ts';
import { hebrewPsalms, parseReference } from '../../src/liturgy/catalog.ts';
import { validateForBundle } from './validate.mjs';

const filenames = {
  calendar: 'calendario_liturgico_br_2027.json',
  sundays: 'complemento_domingos_tc_b_e_vigilia_2027.json',
  weekdays: 'complemento_feriais_verificados_2027_lote1.json',
};

const coverage = { from: '2026-11-29', to: '2027-11-27' };
const checkedOn = '2026-12-12';
const properBrazilUrl = 'https://www.cnbb.org.br/missal-romano-calendario-proprio-dos-santos-brasil/';
const motherChurchUrl = 'https://www.vatican.va/roman_curia/congregations/ccdds/documents/rc_con_ccdds_doc_20180324_notificazione-mater-ecclesiae_po.html';
const aparecidaUrl = 'https://www.aves.org.br/wp-content/uploads/2021/03/Solenidade%20Nossa%20Senhora%20Aparecida%2012%20de%20outubro.pdf#page=4';
const vigilUrl = 'https://arquisp.org.br/wp-content/uploads/2024/12/ano-48b-25-vigilia-pascal-sabado-santo-duplo.pdf';
const liturgicalIndex = 'https://catholic-resources.org/Lectionary/';
const sundayIndex = liturgicalIndex + '1998USL-OrdB.htm';
const adventIndex = liturgicalIndex + '1998USL-Adv-Weekdays.htm';
const weekdayIndex = liturgicalIndex + '1998USL-Ord-Weekdays1.htm';
export const rankLabels = {
  Domingo: ['domingo', 'Domingo'],
  Feria: ['feria', 'Féria'],
  'Feria privilegiada': ['feria', 'Féria privilegiada'],
  Solenidade: ['solenidade', 'Solenidade'],
  Festa: ['festa', 'Festa'],
  'Festa do Senhor': ['festa', 'Festa do Senhor'],
  'Memoria obrigatoria': ['memoria', 'Memória obrigatória'],
  'Dia especial': [null, 'Celebração'],
  'Oitava da Pascoa': [null, 'Oitava da Páscoa'],
  'Triduo Pascal': [null, 'Tríduo Pascal'],
  Comemoracao: [null, 'Comemoração'],
};
export const seasons = {
  Advento: ['advento', 'Advento'],
  'Tempo do Natal': ['natal', 'Tempo do Natal'],
  'Tempo Comum': ['tempo_comum', 'Tempo Comum'],
  Quaresma: ['quaresma', 'Quaresma'],
  'Semana Santa': ['quaresma', 'Semana Santa'],
  'Triduo Pascal': ['triduo', 'Tríduo Pascal'],
  'Tempo Pascal': ['pascoa', 'Tempo Pascal'],
};
export const colors = { roxo: 'violet', branco: 'white', rosa: 'rose', vermelho: 'red', verde: 'green' };
const accents = {
  'Terca-feira': 'Terça-feira', 'Sabado': 'Sábado', Familia: 'Família',
  Conceicao: 'Conceição', Estevao: 'Estêvão', protomartir: 'protomártir',
  Santos: 'Santos', martires: 'mártires', Jose: 'José', Mae: 'Mãe',
  Conversao: 'Conversão', Sao: 'São', apostolo: 'apóstolo', apostolos: 'apóstolos',
  Apresentacao: 'Apresentação', Catedra: 'Cátedra', Paixao: 'Paixão',
  Vigilia: 'Vigília', Pascoa: 'Páscoa', Ressurreicao: 'Ressurreição',
  Anunciacao: 'Anunciação', Ascensao: 'Ascensão', Santissima: 'Santíssima',
  Santissimo: 'Santíssimo', Visitacao: 'Visitação', Coracao: 'Coração',
  presbitero: 'presbítero', Joao: 'João', Tome: 'Tomé', Inacio: 'Inácio',
  Transfiguracao: 'Transfiguração', Lourenco: 'Lourenço', diacono: 'diácono',
  martir: 'mártir', Assuncao: 'Assunção', Exaltacao: 'Exaltação',
  Alcantara: 'Alcântara', Antonio: 'Antônio', Galvao: 'Galvão', Simao: 'Simão',
  Comemoracao: 'Comemoração', Fieis: 'Fiéis', Dedicacao: 'Dedicação',
  Basilica: 'Basílica', Latrao: 'Latrão', Gonzalez: 'González',
  Rodriguez: 'Rodríguez', Septimo: 'Sétimo',
};

export function displayTitle(title) {
  return title.replace(/[A-Za-z]+(?:-feira)?/g, (word) => accents[word] ?? word)
    .replace(/(\d+)([oa])\b/g, (_, number, suffix) => number + (suffix === 'o' ? 'º' : 'ª'));
}

const derived = (value, note, sourceId = 'br-regras-2027') => ({ value, status: 'derivado', sourceId, note });
const unknown = { value: null, status: 'nao_confirmado' };
const notApplicable = { value: null, status: 'nao_se_aplica' };

function calendarDay(day, pilot) {
  const [rank] = rankLabels[day.grau];
  const [season] = seasons[day.tempo_liturgico];
  const cycleNote = 'Calendário temporal calculado para o Brasil. O santoral desta entrega é parcial.';
  let principal = {
    id: 'br-' + day.data,
    title: rank === 'feria' ? unknown : derived(displayTitle(day.celebracao), cycleNote),
    rank: rank === 'feria' ? unknown : rank ? derived(rank, cycleNote) : notApplicable,
    colors: rank === 'feria' || day.data === '2027-03-27' ? unknown : derived([day.cor_liturgica], cycleNote),
  };
  if (day.data === '2026-12-13') {
    principal.colors = derived(['rosa', 'roxo'], 'O rosa é facultativo no III Domingo do Advento.');
  } else if (day.data === '2026-12-12') {
    principal = { ...principal, rank: unknown, colors: unknown };
  } else if (day.data === '2026-12-14') {
    const ref = (value) => ({ value, status: 'conferido', sourceId: 'cnbb-piloto' });
    principal = { ...principal, title: ref(pilot.title), rank: ref('memoria'), colors: ref(['branco']) };
  } else if (day.data === '2027-05-17') {
    const ref = (value) => derived(value, 'Memória na segunda-feira depois de Pentecostes.', 'mater-ecclesiae');
    principal = { ...principal, title: ref('Bem-Aventurada Virgem Maria, Mãe da Igreja'), rank: ref('memoria'), colors: unknown };
  }
  return {
    principal, optional: null, season: derived(season, cycleNote),
    seasonWeek: season === 'triduo' || day.semana === 0 ? notApplicable : derived(day.semana, 'Semana do calendário temporal calculado.'),
  };
}

export function reading(kind, title, reference) {
  const parsed = parseReference(reference);
  assert.ok(parsed, 'Referência inválida: ' + reference);
  const pair = parsed.psalmNumbers;
  const result = { kind, title, reference };
  if (pair) {
    const [vulgate, hebrew = vulgate] = pair;
    assert.ok(hebrewPsalms(vulgate).includes(hebrew), 'Numeração dupla ausente ou incompatível: ' + reference);
    result.psalm = { vulgate, hebrew };
  } else if (kind === 'psalm') {
    result.canticle = true;
  }
  return result;
}

function relatedReferences(kind, label, references) {
  return references.map((reference) => {
    const { kind: _kind, title: _title, ...parts } = reading(kind, '', reference);
    return { label, ...parts };
  });
}

function buildForm(date, refs, source) {
  const { primeira_leitura, salmo, segunda_leitura, evangelho, evangelho_forma_breve, segunda_leitura_forma_breve } = refs;
  const title = date === '2026-12-25' ? 'Missa do dia de Natal'
    : date === '2027-03-25' ? 'Missa da Ceia do Senhor'
      : date === '2027-03-26' ? 'Celebração da Paixão do Senhor'
        : date === '2027-05-16' ? 'Missa do dia de Pentecostes'
          : 'Referências do dia';
  const items = [reading('reading', 'Primeira leitura', primeira_leitura), reading('psalm', 'Salmo responsorial', salmo)];
  if (segunda_leitura) {
    const second = reading('reading', 'Segunda leitura', segunda_leitura);
    if (segunda_leitura_forma_breve) second.relatedReferences = relatedReferences('reading', 'Forma breve', [segunda_leitura_forma_breve]);
    items.push(second);
  }
  const gospel = reading('gospel', 'Evangelho', evangelho);
  if (evangelho_forma_breve) gospel.relatedReferences = relatedReferences('gospel', 'Forma breve', [evangelho_forma_breve]);
  items.push(gospel);
  return { id: 'dia', name: title, referenceSource: source, readings: items };
}

function buildVigil(input) {
  const { antigo_testamento, epistola, salmo_aleluia, evangelho } = input.referencias;
  assert.equal(antigo_testamento.length, 7);
  assert.equal(input.opcoes_pastorais.obrigatoria_at, 3);
  const readings = antigo_testamento.flatMap((item, index) => {
    const number = index + 1;
    assert.equal(item.ordem, number);
    assert.equal(item.obrigatoria, number === 3);
    const title = number + 'ª leitura do Antigo Testamento' + (item.obrigatoria ? ' (obrigatória)' : '');
    const first = reading('reading', title, item.leitura);
    if (item.forma_breve) first.relatedReferences = relatedReferences('reading', 'Forma breve', [item.forma_breve]);
    const [psalm, ...parts] = item.salmo.split(/;\s*(?=Sl\s)/);
    const alternatives = item.salmo_alternativo?.split(' ou ') ?? [];
    const second = reading('psalm', 'Salmo ou cântico da ' + number + 'ª leitura', psalm);
    if (parts.length || alternatives.length) second.relatedReferences = [
      ...relatedReferences('psalm', 'Continuação', parts),
      ...relatedReferences('psalm', 'Alternativa', alternatives),
    ];
    return [first, second];
  });
  readings.push(
    reading('reading', 'Epístola', epistola),
    reading('psalm', 'Salmo de aclamação', salmo_aleluia),
    reading('gospel', 'Evangelho', evangelho),
  );
  return { id: 'vigilia', name: 'Vigília Pascal na Noite Santa', referenceSource: vigilUrl, readings };
}

function matchesDateRange(days) {
  const start = Date.parse(coverage.from);
  assert.equal(days.length, 364);
  assert.equal(days.at(-1)?.data, coverage.to);
  for (const [index, day] of days.entries()) {
    assert.equal(day.data, new Date(start + index * 86_400_000).toISOString().slice(0, 10));
    assert.ok(rankLabels[day.grau] && seasons[day.tempo_liturgico] && colors[day.cor_liturgica], day.data);
    assert.ok(['confirmada_olm', 'pendente_verificacao_olm'].includes(day.referencias_status), day.data);
    assert.equal(Boolean(day.referencias), day.referencias_status === 'confirmada_olm', day.data);
  }
}

export function adaptAntigravity2027(calendar, sundays, weekdays, pilot) {
  assert.equal(calendar.ano_liturgico, 2027);
  assert.equal(calendar.ciclo_dominical, 'B');
  assert.equal(calendar.ciclo_ferial, 'I');
  assert.equal(sundays._metadados_internos.ano_liturgico, 2027);
  assert.equal(sundays._metadados_internos.ciclo_dominical, 'B');
  assert.equal(weekdays._metadados_internos.ano_liturgico, 2027);
  assert.equal(weekdays._metadados_internos.ciclo_ferial, 'I');
  matchesDateRange(calendar.dias);
  validateForBundle(pilot);
  assert.equal(sundays.domingos_tempo_comum_ano_b.length, 26);
  assert.equal(weekdays.feriais.length, 16);
  const base = new Map(calendar.dias.map((day) => [day.data, day]));
  const verified = new Map();
  const add = (item, source) => {
    assert.ok(base.has(item.data) && !verified.has(item.data), 'Data repetida ou fora do ano: ' + item.data);
    assert.equal(item.referencias_status, 'confirmada_olm', item.data);
    verified.set(item.data, { form: buildForm(item.data, item.referencias, source) });
  };

  for (const day of calendar.dias) {
    if (day.referencias_status !== 'confirmada_olm') continue;
    if (day.data === '2027-10-12') {
      const referencias = { ...day.referencias, salmo: 'Sl 44(45),11-12a.12b-13.14-15a.15b-16' };
      add({ ...day, referencias }, aparecidaUrl);
    } else add(day, liturgicalIndex);
  }
  assert.equal(verified.size, 38);
  for (const day of sundays.domingos_tempo_comum_ano_b) {
    const target = base.get(day.data);
    assert.ok(target?.dia_semana === 'Domingo' && target.tempo_liturgico === 'Tempo Comum' &&
      target.semana === day.semana && target.grau === 'Domingo', day.data);
    add(day, sundayIndex);
  }
  for (const day of weekdays.feriais) {
    const target = base.get(day.data);
    assert.ok(target?.grau === 'Feria' && target.tempo_liturgico === day.tempo_liturgico &&
      target.semana === day.semana && target.dia_semana !== 'Domingo', day.data);
    add(day, day.tempo_liturgico === 'Advento' ? adventIndex : weekdayIndex);
  }
  const vigil = sundays.vigilia_pascal;
  assert.equal(vigil.data, '2027-03-27');
  assert.equal(vigil.referencias_status, 'confirmada_olm');
  assert.ok(!verified.has(vigil.data));
  verified.set(vigil.data, { form: buildVigil(vigil) });
  assert.equal(verified.size, 81);

  const pilotDays = new Map(pilot.days.map((day) => [day.date, day]));
  assert.ok(pilotDays.has('2026-12-13') && pilotDays.has('2026-12-14'));
  const days = calendar.dias.flatMap((day) => {
    if (pilotDays.has(day.data)) return [pilotDays.get(day.data)];
    const entry = verified.get(day.data);
    if (!entry) return [];
    return [{
      date: day.data, title: displayTitle(day.celebracao), color: colors[day.cor_liturgica],
      rank: rankLabels[day.grau][1], season: seasons[day.tempo_liturgico][1], forms: [entry.form],
    }];
  });

  const liturgy = {
    schemaVersion: 2, coverage, partialCoverage: true,
    calendarCredit: 'Referências do OLM, conferências complementares e piloto das Edições CNBB. As edições de texto, quando disponíveis, recebem créditos próprios.',
    sources: [], days,
  };
  const calendarData = {
    schemaVersion: 1, calendarId: 'roman-current-br', packageVersion: 'br-2027-antigravity-1',
    synthetic: false,
    usageClearance: { status: 'autorizado', note: 'Integração autorizada do calendário factual fornecido para o Brisa. Sem textos do Missal ou do Lecionário.' },
    sources: [
      { id: 'br-regras-2027', kind: 'cnbb-artigo', title: 'Calendário temporal do Brasil, cálculo da entrega Antigravity', edition: 'Ano litúrgico 2027, Missal Romano no Brasil, 3ª edição', reference: properBrazilUrl, accessedOn: checkedOn },
      { id: 'cnbb-piloto', kind: 'app-oficial', title: 'Liturgia Diária das Edições CNBB', edition: 'Consultada em 12/12/2026', reference: 'https://liturgiadiaria.edicoescnbb.com.br/', accessedOn: checkedOn },
      { id: 'mater-ecclesiae', kind: 'decreto', title: 'Memória de Maria, Mãe da Igreja', edition: 'Notificação de 24/03/2018', reference: motherChurchUrl, accessedOn: checkedOn },
    ],
    coverage: [coverage],
    days: Object.fromEntries(calendar.dias.map((day) => [day.data, calendarDay(day, pilotDays.get(day.data))])),
  };
  const calendarCheck = validateCurrentCalendarPackage(calendarData);
  assert.ok(calendarCheck.ok, 'Calendário inválido: ' + calendarCheck.reason);
  const summary = validateForBundle(liturgy);
  assert.equal(summary.days, 82);
  assert.equal(summary.withText, 0);
  return { calendarData, liturgy, summary };
}

export function writeCatalog(path, envelope, entries, field, delimiters) {
  // Um registro por linha permite comparar as datas do pacote com o arquivo de origem.
  const header = JSON.stringify(envelope, null, 2).replace(/\n\}$/, ',');
  writeFileSync(path, header + '\n  "' + field + '": ' + delimiters[0] + '\n' +
    entries.join(',\n') + '\n  ' + delimiters[1] + '\n}\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  assert.ok(args[0] && args.slice(1).every((arg) => arg === '--write') && args.length <= 2,
    'Uso: node tools/liturgy/adapt-antigravity-2027.mjs PASTA_DA_ENTREGA [--write]');
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const inputs = Object.values(filenames).map((filename) => read(resolve(args[0], filename)));
  const pilot = read(new URL('./manifests/piloto-2026-12-13_14.json', import.meta.url));
  const { calendarData, liturgy, summary } = adaptAntigravity2027(...inputs, pilot);
  if (args.includes('--write')) {
    const liturgyFile = new URL('../../src/liturgy/data.json', import.meta.url);
    const currentLiturgy = read(liturgyFile);
    assert.ok(!currentLiturgy.sources.some(({ verses }) => Object.keys(verses).length) &&
      currentLiturgy.days.length <= liturgy.days.length,
    'A base Antigravity não pode sobrescrever o acervo integrado. Use o integrador aditivo do lote CNBB.');
    const { days, ...calendarEnvelope } = calendarData;
    const calendarFile = new URL('../../src/breviario/current-calendar-data.json', import.meta.url);
    const values = Object.entries(days).map(([key, value]) => '    ' + JSON.stringify(key) + ': ' + JSON.stringify(value));
    const header = JSON.stringify(calendarEnvelope, null, 2).split('\n').slice(1, -1).map((line) => '  ' + line).join('\n');
    writeFileSync(calendarFile, '{\n  "brisaCurrentCalendar": {\n' + header +
      ',\n    "days": {\n' + values.map((line) => '  ' + line).join(',\n') + '\n    }\n  }\n}\n');
    const { days: readings, ...envelope } = liturgy;
    writeCatalog(liturgyFile, envelope,
      readings.map((day) => '    ' + JSON.stringify(day)), 'days', ['[', ']']);
  }
  console.log(JSON.stringify({ calendarDays: Object.keys(calendarData.days).length, ...summary, noReferences: 364 - summary.days }));
}
