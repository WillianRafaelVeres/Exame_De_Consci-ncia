import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createCurrentCalendar, validateCurrentCalendarPackage } from '../../../src/breviario/currentCalendar.ts';
import { addDays } from '../../../src/breviario/liturgicalCalendar.ts';
import { calendarFixture, fixtureWithClearance } from './current-calendar-fixture.mjs';

const query = createCurrentCalendar(calendarFixture, { allowSynthetic: true });
const alpha = '2098-12-31';
const beta = '2099-01-01';
const gamma = '2099-01-04';

test('busca a data civil inteira e atravessa a virada do ano nos dois sentidos', () => {
  assert.equal(query(alpha).day.principal.title.value, 'Celebração Fictícia Alfa');
  assert.equal(addDays(alpha, 1), beta);
  assert.equal(query(beta).day.principal.title.value, 'Celebração Fictícia Beta');
  assert.equal(addDays(beta, -1), alpha);
  assert.equal(query(addDays(beta, -1)).day.principal.title.value, 'Celebração Fictícia Alfa');
  assert.equal(query('2097-12-31').kind, 'fora_da_cobertura');
});

test('informa o intervalo inclusivo e preserva lacunas sem recorrer a outro dia', () => {
  for (const date of ['2098-12-30', '2099-01-02', '2099-01-03', '2099-01-05']) {
    assert.deepEqual(query(date), { kind: 'fora_da_cobertura', date, coverage: calendarFixture.coverage });
  }
  const day = query(gamma).day;
  assert.deepEqual(day.principal.colors.value, ['rosa', 'roxo']);
  assert.equal(day.optional[0].rank.value, 'memoria_facultativa');
  assert.equal(day.seasonWeek.value, 3);
});

test('distingue campo ausente, não confirmado e sem celebrações facultativas', () => {
  assert.deepEqual(query(alpha).day.optional, []);
  assert.deepEqual(query(beta).day.principal.colors, { value: null, status: 'nao_confirmado' });
  assert.equal(query(beta).day.optional, null);
  assert.deepEqual(query(beta).day.seasonWeek, { value: null, status: 'nao_se_aplica' });
});

test('distingue fonte ausente, inválida e sem autorização', async () => {
  const file = JSON.parse(await readFile(new URL('../../../src/breviario/current-calendar-data.json', import.meta.url), 'utf8'));
  const deployed = validateCurrentCalendarPackage(file.brisaCurrentCalendar);
  assert.ok(deployed.ok || deployed.reason === 'ausente', 'Acervo embutido precisa de validação de lançamento');
  assert.deepEqual(createCurrentCalendar(null)(alpha), { kind: 'sem_fonte', date: alpha, reason: 'ausente' });
  assert.deepEqual(createCurrentCalendar({ schemaVersion: 22 })(alpha), { kind: 'sem_fonte', date: alpha, reason: 'invalido' });
  assert.deepEqual(createCurrentCalendar(calendarFixture)(alpha), { kind: 'sem_fonte', date: alpha, reason: 'nao_autorizado' });
  assert.equal(createCurrentCalendar(fixtureWithClearance())(alpha).kind, 'ok');
});

test('recusa calendário de 1962 e pacotes malformados antes de consultar', () => {
  const cases = [
    ['identificador', (pack) => { pack.calendarId = 'roman-1962'; }],
    ['cobertura invertida', (pack) => { pack.coverage[0].from = '2099-01-02'; }],
    ['sobreposição', (pack) => { pack.coverage[1].from = pack.coverage[0].to; }],
    ['intervalos fora de ordem', (pack) => { pack.coverage.reverse(); }],
    ['data faltante', (pack) => { delete pack.days[alpha]; }],
    ['data excedente', (pack) => { pack.days['2099-01-03'] = pack.days[alpha]; }],
    ['dia trocado por um fora da cobertura', (pack) => {
      pack.days['2099-01-03'] = pack.days[alpha]; delete pack.days[alpha];
    }],
    ['fonte inexistente', (pack) => { pack.days[alpha].season.sourceId = 'outra-fonte'; }],
    ['fonte duplicada', (pack) => { pack.sources.push(pack.sources[0]); }],
    ['campo conferido nulo', (pack) => { pack.days[alpha].principal.title.value = null; }],
    ['campo desconhecido com valor', (pack) => { pack.days[beta].principal.colors.value = ['verde']; }],
    ['derivação sem nota', (pack) => { delete pack.days[alpha].season.note; }],
    ['data da fonte inválida', (pack) => { pack.sources[0].accessedOn = '2099-02-29'; }],
    ['cor repetida', (pack) => { pack.days[gamma].principal.colors.value = ['rosa', 'rosa']; }],
  ];
  for (const [label, change] of cases) {
    const pack = fixtureWithClearance();
    change(pack);
    assert.deepEqual(createCurrentCalendar(pack)(alpha), { kind: 'sem_fonte', date: alpha, reason: 'invalido' }, label);
  }
});

test('regra de lançamento rejeita autorização pendente, fontes fictícias e dados secundários', () => {
  const pending = fixtureWithClearance();
  pending.usageClearance.status = 'pendente';
  assert.deepEqual(validateCurrentCalendarPackage(pending, { allowSynthetic: true }), { ok: false, reason: 'nao_autorizado' });

  const fakeSource = fixtureWithClearance();
  fakeSource.sources[0].kind = 'ficticia';
  assert.deepEqual(validateCurrentCalendarPackage(fakeSource), { ok: false, reason: 'nao_autorizado' });

  const secondary = fixtureWithClearance();
  secondary.sources.push({ ...secondary.sources[0], id: 'f2', kind: 'secundaria' });
  secondary.days[alpha].principal.rank = { ...secondary.days[alpha].principal.rank, status: 'secundario', sourceId: 'f2' };
  assert.deepEqual(validateCurrentCalendarPackage(secondary), { ok: false, reason: 'nao_autorizado' });
});

test('recusa datas inválidas e valida dia bissexto', () => {
  for (const date of ['', '2099-02-30', '2099-02-29', '2099-01-1', '2099-13-01']) {
    assert.deepEqual(query(date), { kind: 'data_invalida' });
  }
  assert.equal(query('2096-02-29').kind, 'fora_da_cobertura');
});

test('consulta e soma a partir da data civil local em UTC−3, UTC+14 e UTC−12', () => {
  const format = new URL('../../../src/breviario/ui/format.ts', import.meta.url).href;
  const calendar = new URL('../../../src/breviario/currentCalendar.ts', import.meta.url).href;
  const fixture = new URL('./current-calendar-fixture.mjs', import.meta.url).href;
  const js = [
    "import { localTodayISO, addDays } from " + JSON.stringify(format) + ";",
    "import { createCurrentCalendar } from " + JSON.stringify(calendar) + ";",
    "import { calendarFixture } from " + JSON.stringify(fixture) + ";",
    "const date = localTodayISO(new Date('2099-01-01T00:30:00Z'));",
    "const query = createCurrentCalendar(calendarFixture, { allowSynthetic: true });",
    "console.log(date + '/' + query(date).kind + '/' + addDays(date, 1));",
  ].join('\n');
  const zones = [
    ['America/Sao_Paulo', '2098-12-31/ok/2099-01-01'],
    ['Pacific/Kiritimati', '2099-01-01/ok/2099-01-02'],
    ['Etc/GMT+12', '2098-12-31/ok/2099-01-01'],
  ];
  for (const [TZ, expected] of zones) {
    const child = spawnSync(process.execPath, [
      '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', '--input-type=module',
      '--import', new URL('../../prayers/load-ts.mjs', import.meta.url).href, '-e', js,
    ], { encoding: 'utf8', env: { ...process.env, TZ } });
    assert.equal(child.status, 0, child.stderr);
    assert.equal(child.stdout.trim(), expected, TZ);
  }
});

test('consulta o pacote local sem usar a rede', (t) => {
  const fetch = t.mock.method(globalThis, 'fetch', () => { throw new Error('A consulta deve ser local'); });
  assert.equal(query(alpha).kind, 'ok');
  assert.equal(query('2099-01-02').kind, 'fora_da_cobertura');
  assert.equal(createCurrentCalendar(null)(alpha).kind, 'sem_fonte');
  assert.equal(fetch.mock.callCount(), 0);
});

test('calendário empacotado tem 364 datas e preserva as cinco referências brasileiras da especificação', async () => {
  const { brisaCurrentCalendar } = JSON.parse(await readFile(new URL('../../../src/breviario/current-calendar-data.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(brisaCurrentCalendar.days).length, 364);
  const calendar = createCurrentCalendar(brisaCurrentCalendar);
  const cases = [
    ['2026-12-13', 'domingo', ['rosa', 'roxo'], 'advento'],
    ['2027-01-03', 'solenidade', ['branco'], 'natal'],
    ['2027-05-09', 'solenidade', ['branco'], 'pascoa'],
    ['2027-05-27', 'solenidade', ['branco'], 'tempo_comum'],
    ['2027-10-12', 'solenidade', ['branco'], 'tempo_comum'],
  ];
  for (const [date, rank, colors, season] of cases) {
    const day = calendar(date).day;
    assert.equal(day.principal.rank.value, rank);
    assert.deepEqual(day.principal.colors.value, colors);
    assert.equal(day.season.value, season);
  }
  assert.match(calendar('2027-10-12').day.principal.title.value, /Conceição Aparecida/);
  assert.equal(calendar('2026-12-14').day.principal.title.value, 'São João da Cruz, presbítero e doutor');
  assert.equal(calendar('2027-02-10').day.seasonWeek.status, 'nao_se_aplica');
  assert.equal(calendar('2026-12-17').day.principal.title.status, 'derivado');
  assert.equal(calendar('2026-12-17').day.principal.rank.value, 'feria');
  assert.equal(calendar('2026-12-12').day.principal.rank.value, 'festa');
  const carmo = calendar('2027-07-16').day.principal;
  assert.match(carmo.title.value, /Monte Carmelo/);
  assert.equal(carmo.title.status, 'conferido');
  assert.equal(carmo.rank.value, 'festa');
  assert.equal(carmo.colors.status, 'nao_confirmado');
  assert.equal(calendar('2026-12-17').day.optional, null);
  assert.equal(calendar('2026-11-30').day.principal.title.value, 'Santo André, Apóstolo');
  assert.equal(calendar('2026-11-30').day.principal.rank.value, 'festa');
  assert.equal(calendar('2026-11-30').day.principal.colors.status, 'nao_confirmado');
  assert.equal(calendar('2026-12-03').day.principal.title.value, 'São Francisco Xavier, presbítero');
  assert.equal(calendar('2026-12-07').day.principal.title.value, 'Santo Ambrósio, bispo e doutor da Igreja');
  assert.equal(calendar('2026-11-28').kind, 'fora_da_cobertura');
  assert.equal(calendar('2027-11-28').kind, 'fora_da_cobertura');
});
