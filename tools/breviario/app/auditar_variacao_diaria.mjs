// Auditoria "as Horas mudam a cada dia?" (docs/breviario/auditoria-variacao-diaria-2.0.3.md).
//
// Monta cada Hora com o mesmo código do app (src/breviario/repository.ts, com o pacote de conteúdo)
// e compara o texto entre dias vizinhos, parte por parte. Só lê o banco; termina com erro se achar
// repetição que a liturgia não explica.
//
// Uso: node tools/breviario/app/auditar_variacao_diaria.mjs [--json]
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { BreviarioRepository, displayPtLine, HOUR_NAMES_PT, plainText } from '../../../src/breviario/repository.ts';
import { addDays, easterSunday } from '../../../src/breviario/liturgicalCalendar.ts';
import { createCurrentCalendar } from '../../../src/breviario/currentCalendar.ts';

const file = (path) => new URL('../../../' + path, import.meta.url);
const json = (path) => JSON.parse(readFileSync(file(path), 'utf8'));
const sha = (value, size = 12) => createHash('sha256').update(value).digest('hex').slice(0, size);

const db = new DatabaseSync(file('assets/breviario/breviario.db'), { readOnly: true });
const repo = new BreviarioRepository({
  async getFirst(sql, params) { return db.prepare(sql).get(...params) ?? null; },
  async getAll(sql, params) { return db.prepare(sql).all(...params); },
}, {
  patch: json('src/breviario/contentPatch.json'),
  baseSha256: createHash('sha256').update(readFileSync(file('assets/breviario/breviario.db'))).digest('hex'),
});
const HOURS = [0, 1, 2, 3, 4, 5, 6, 7];

// ---------------------------------------------------------------- partes de uma Hora

const PARTS = ['Invitatório', 'Hino', 'Salmos (quais)', 'Antífonas dos salmos', 'Leituras', 'Responsórios das leituras',
  'Versículos e Te Deum',
  'Capítulo, responsório e versículo', 'Leitura breve', 'Antífona do cântico', 'Oração', 'Comemorações',
  'Martirológio', 'Antífona final de Nossa Senhora', 'Abertura, preces e conclusão'];

/** Separa o latim (completo em todos os dias) nas partes que o usuário reconhece. */
function partsOf(office) {
  const parts = {};
  const add = (part, text) => { (parts[part] ??= []).push(text); };
  let section = '';
  for (const block of office.blocks) {
    const first = block.la[0] ? plainText(block.la[0]) : '';
    if (block.la[0]?.kind === 'heading') section = first;
    // nas Matinas, versículos e leituras vêm em blocos sem título próprio
    const lesson = block.la.findIndex((line) => line.kind === 'heading' && /^Lectio \d/.test(plainText(line)));
    let inHymn = false;
    let inCommemoration = false;
    let afterLesson = false;
    block.la.forEach((line, index) => {
      // o título da seção traz a origem do texto ("ex Proprio"), que não é texto rezado
      if (index === 0 && line.kind === 'heading') return;
      const text = plainText(line);
      if (lesson >= 0) {
        add(afterLesson ? 'Responsórios das leituras' : 'Leituras', text);
        if (/^℟\. Deo grátias/.test(text)) afterLesson = true;
      } else if (/^Invitatorium/.test(section)) add('Invitatório', text);
      else if (/^Martyrologium/.test(section) && !/^℣\. Pretiósa/.test(first)) add('Martirológio', text);
      else if (/^Antiphona finalis/.test(section)) add('Antífona final de Nossa Senhora', text);
      else if (/^Te Deum/.test(section)) add('Versículos e Te Deum', text);
      else if (/^Hymnus/.test(section)) add('Hino', text);
      else if (/^Lectio brevis/.test(section) && office.hour === 2) add('Leitura breve', text);
      else if (/^(Capitulum|Versus)/.test(section)) {
        if (line.kind === 'title' && /^Hymnus/.test(text)) inHymn = true;
        else if (inHymn && /^(versicle|response|labeled|antiphon)$/.test(line.kind)) inHymn = false;
        add(inHymn ? 'Hino' : 'Capítulo, responsório e versículo', text);
      } else if (/^Canticum/.test(section)) {
        if (line.kind === 'antiphon') add('Antífona do cântico', text);
      } else if (/^Oratio/.test(section)) {
        if (line.kind === 'title' && /^Commemoratio/.test(text)) inCommemoration = true;
        add(inCommemoration ? 'Comemorações' : 'Oração', text);
      } else if (/^Psalmi/.test(section)) {
        // o Glória e os versos acompanham o salmo; basta o título para saber qual é
        if (/^(℣\. Glória Patri|℟\. Sicut erat)/.test(text) || line.kind === 'verse') return;
        if (line.kind === 'antiphon') add('Antífonas dos salmos', text);
        else if (/^(Psalmus|Canticum)/.test(text)) add('Salmos (quais)', text.replace(/ \[\d+\]$/, ''));
        else if (office.hour === 0) add('Versículos e Te Deum', text);
        else if (line.kind !== 'title') add('Abertura, preces e conclusão', text);
      } else add('Abertura, preces e conclusão', text);
    });
  }
  const out = {};
  for (const [part, texts] of Object.entries(parts)) out[part] = texts.join('\n');
  return out;
}

const cache = new Map();
/** A Hora já resumida: impressão digital do que aparece em latim e em português, e de cada parte. */
async function summary(date, hour, withParts = true) {
  const key = date + '/' + hour;
  const cached = cache.get(key);
  if (cached && (cached.parts || !withParts)) return cached;
  const office = await repo.getOffice(date, hour);
  assert.ok(office && office.blocks.length, `sem texto em ${date}, ${HOUR_NAMES_PT[hour]}`);
  // compara só o texto rezado: o título da seção (e a origem que ele cita) fica fora
  const prayed = (lines, textAt) => lines.map((line, i) => (i === 0 && line.kind === 'heading' ? '' : textAt(i))).join('\n');
  const value = {
    la: sha(office.blocks.map(({ la }) => prayed(la, (i) => plainText(la[i]))).join('\n\n')),
    pt: sha(office.blocks.map((block) => prayed(block.pt, (i) => plainText(displayPtLine(block, i).line))).join('\n\n')),
    parts: withParts ? partsOf(office) : null,
  };
  cache.set(key, value);
  return value;
}

function range(from, to) {
  const out = [];
  for (let date = from; date <= to; date = addDays(date, 1)) out.push(date);
  return out;
}

// ---------------------------------------------------------------- 1. todo o banco, dia contra dia seguinte

const info = await repo.getInfo();
const allDates = range(info.rangeStart, info.rangeEnd);
const equalNextDay = HOURS.map(() => []);
const equalNextWeek = HOURS.map(() => 0);
let onlyOneLanguageChanged = 0;
for (const hour of HOURS) {
  let previous = null;
  const week = [];
  for (const date of allDates) {
    const current = await summary(date, hour, false);
    if (previous) {
      if (current.la === previous.la && current.pt === previous.pt) equalNextDay[hour].push(addDays(date, -1));
      else if (current.pt === previous.pt) onlyOneLanguageChanged++;
    }
    previous = current;
    if (week.length === 7 && week.shift() === current.la) equalNextWeek[hour]++;
    week.push(current.la);
  }
  cache.clear();
}

// ---------------------------------------------------------------- 2. um ano litúrgico, parte por parte

const YEAR = ['2026-11-29', '2027-11-27'];
const yearDates = range(...YEAR);
const changes = HOURS.map(() => ({}));
for (const hour of HOURS) {
  for (let i = 1; i < yearDates.length; i++) {
    const a = (await summary(yearDates[i - 1], hour)).parts;
    const b = (await summary(yearDates[i], hour)).parts;
    for (const part of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const count = (changes[hour][part] ??= { pares: 0, mudou: 0, textos: new Set() });
      count.pares++;
      if (a[part] !== b[part]) count.mudou++;
      if (b[part]) count.textos.add(sha(b[part]));
    }
  }
}

// ---------------------------------------------------------------- 3. períodos escolhidos

const PERIODS = [
  ['Tempo depois de Pentecostes', '2026-07-05', '2026-07-12'],
  ['Advento', '2026-12-13', '2026-12-20'],
  ['Hoje: fim do Advento', '2026-12-20', '2026-12-25'],
  ['Natal e virada do ano', '2026-12-25', '2027-01-02'],
  ['Epifania', '2027-01-02', '2027-01-10'],
  ['Quaresma', '2027-02-14', '2027-02-21'],
  ['Oitava da Páscoa', '2027-03-28', '2027-04-04'],
  ['Tempo Pascal', '2027-04-11', '2027-04-18'],
  ['Agosto', '2027-08-01', '2027-08-08'],
];
const periods = [];
for (const [name, from, to] of PERIODS) {
  const dates = range(from, to);
  const hours = [];
  for (const hour of HOURS) {
    const values = [];
    for (const date of dates) values.push(await summary(date, hour));
    const psalms = new Set(values.map((value) => value.parts['Salmos (quais)']));
    hours.push({ textos: new Set(values.map((value) => value.la)).size, salmos: psalms.size });
  }
  periods.push({ name, from, to, dias: dates.length, hours });
}

// do Natal ao Ano-Novo o app mais "parece igual": o que muda, afinal, de um dia para o outro?
const octave = [];
for (const date of range('2026-12-25', '2027-01-01')) {
  const next = addDays(date, 1);
  for (const hour of HOURS) {
    const a = (await summary(date, hour)).parts;
    const b = (await summary(next, hour)).parts;
    octave.push([date, next, HOUR_NAMES_PT[hour], PARTS.filter((part) => a[part] !== b[part])]);
  }
}

// ---------------------------------------------------------------- 4. a data certa recebe o ofício certo

const easter = easterSunday(2027);
const EXPECTED = [
  ['2026-12-25', /Nativitate Domini/], ['2026-12-26', /Stephani/], ['2027-01-01', /Octav/],
  ['2027-01-06', /Epiphania/], ['2027-03-19', /[IJ]oseph/], ['2027-06-29', /Petri et Pauli/],
  ['2027-08-15', /Assumptione/], ['2027-11-01', /Omnium Sanctorum/],
  [addDays(easter, -46), /Cinerum/], [easter, /Resurrectionis/], [addDays(easter, 39), /Ascensione/],
  [addDays(easter, 49), /Pentecostes/],
];
for (const [date, title] of EXPECTED) {
  const day = await repo.getDay(date);
  const lauds = await repo.getOffice(date, 1);
  assert.match(day.titleLa, title, date);
  assert.ok(lauds.header.title.map((run) => run[1]).join('').startsWith(day.titleLa), `cabeçalho de ${date}`);
}

// ---------------------------------------------------------------- 5. fora do período e os dois calendários

for (const date of [addDays(info.rangeStart, -1), addDays(info.rangeEnd, 1), '1999-06-01']) {
  assert.equal(await repo.getDay(date), null);
  for (const hour of HOURS) assert.equal(await repo.getOffice(date, hour), null, 'fora do período nunca usa outro dia');
}
// nada no caminho do texto consulta a preferência de calendário
for (const path of ['src/breviario/repository.ts', 'src/breviario/database.ts', 'src/breviario/ui/hooks.ts', 'app/breviario/hora.tsx']) {
  assert.doesNotMatch(readFileSync(file(path), 'utf8'), /preferences\.calendar|currentCalendar/, path);
}
const currentCalendar = createCurrentCalendar(json('src/breviario/current-calendar-data.json').brisaCurrentCalendar);
const calendars = [];
for (const date of [...range('2026-12-23', '2027-01-06')]) {
  const day = await repo.getDay(date);
  const current = currentCalendar(date);
  calendars.push([date, current.kind === 'ok' ? current.day.principal.title.value ?? '(não confirmada)' : current.kind, day.titlePt ?? day.titleLa]);
}

// ---------------------------------------------------------------- resultado

const last = allDates.length - 1;
const pct = (n, total) => (total ? (100 * n / total).toFixed(n === total || !n ? 0 : 1) + '%' : '-');
const report = {
  banco: { inicio: info.rangeStart, fim: info.rangeEnd, dias: allDates.length },
  iguais_ao_dia_seguinte: Object.fromEntries(HOURS.map((h) => [HOUR_NAMES_PT[h], equalNextDay[h].length])),
  iguais_uma_semana_depois: Object.fromEntries(HOURS.map((h) => [HOUR_NAMES_PT[h], equalNextWeek[h]])),
  vesperas_iguais: equalNextDay[6],
  mudou_so_em_latim: onlyOneLanguageChanged,
  ano: Object.fromEntries(HOURS.map((h) => [HOUR_NAMES_PT[h], Object.fromEntries(PARTS.filter((p) => changes[h][p])
    .map((p) => [p, { mudou: changes[h][p].mudou, pares: changes[h][p].pares, textos: changes[h][p].textos.size }]))])),
  periodos: periods,
  oitava_do_natal: octave,
  calendarios: calendars,
};
if (process.argv.includes('--json')) console.log(JSON.stringify(report, null, 1));
else {
  console.log(`Banco: ${info.rangeStart} a ${info.rangeEnd} (${allDates.length} dias)`);
  console.log(`\nHora inteira igual à do dia seguinte (${last} pares de dias):`);
  for (const h of HOURS) console.log(`  ${HOUR_NAMES_PT[h].padEnd(10)} ${equalNextDay[h].length} (${pct(equalNextDay[h].length, last)}); ao mesmo dia da semana seguinte: ${equalNextWeek[h]} (${pct(equalNextWeek[h], last - 6)})`);
  console.log(`  Vésperas iguais: ${equalNextDay[6].join(', ')}`);
  console.log(`  Pares em que só o latim mudou: ${onlyOneLanguageChanged}`);
  console.log(`\nQuantas vezes cada parte muda de um dia para o outro, ${YEAR.join(' a ')}:`);
  for (const h of HOURS) {
    console.log('  ' + HOUR_NAMES_PT[h]);
    for (const part of PARTS) {
      const count = changes[h][part];
      if (count) console.log(`    ${part.padEnd(34)} ${String(count.mudou).padStart(3)}/${count.pares} ${pct(count.mudou, count.pares).padStart(6)}   ${count.textos.size} textos diferentes`);
    }
  }
  console.log('\nTextos diferentes / conjuntos de salmos diferentes por período:');
  for (const p of periods) {
    console.log(`  ${p.name}, ${p.from} a ${p.to} (${p.dias} dias)`);
    console.log('    ' + p.hours.map((v, h) => `${HOUR_NAMES_PT[h]} ${v.textos}/${v.salmos}`).join(' · '));
  }
  console.log('\nOitava do Natal, partes que mudam de um dia para o outro:');
  for (const [from, to, hour, parts] of octave) console.log(`  ${from} → ${to}  ${hour.padEnd(10)} ${parts.join('; ') || 'nada'}`);
  console.log('\nNome do dia em cada calendário (o texto das Horas é o mesmo nos dois):');
  for (const [date, current, legacy] of calendars) console.log(`  ${date}  atual: ${current}  |  1962: ${legacy}`);
}

// O defeito procurado: da Matinas à Noa nenhum dia pode repetir o anterior; as Vésperas só se
// repetem em 29 e 30/12, dentro da Oitava do Natal.
for (const h of [0, 1, 2, 3, 4, 5]) assert.deepEqual(equalNextDay[h], [], HOUR_NAMES_PT[h] + ' repetida');
assert.ok(equalNextDay[6].every((date) => date.endsWith('-12-29')), 'Vésperas repetidas fora da Oitava do Natal');
