import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hebrewPsalms, parseReference, queryDay } from '../../src/liturgy/catalog.ts';
import { fictionalCatalog } from './fixture.mjs';
import { importPackage } from './import-package.mjs';
import { validateCatalog, validateForBundle } from './validate.mjs';
import { applyDigitization } from './digitization-corrections.mjs';
import { indexGraphicAnnotations, keepsGraphicMarks } from './graphic-annotations.mjs';

const copy = () => structuredClone(fictionalCatalog);
const manifestPath = fileURLToPath(new URL('./manifests/piloto-2026-12-13_14.json', import.meta.url));
const manifest = () => JSON.parse(readFileSync(manifestPath, 'utf8'));
const show = (catalog, date = '2026-12-12') => queryDay(catalog, date, { allowFictional: true });
const form = (catalog) => show(catalog).day.forms[0];
// Leituras do primeiro formulário: 0 primeira, 1 salmo, 2 evangelho. Os formulários da fixture
// partilham objetos, então cada teste altera uma cópia própria da leitura.
const change = (catalog, index, fields) => {
  const readings = [...catalog.days[0].forms[0].readings];
  readings[index] = { ...structuredClone(readings[index]), ...fields };
  catalog.days[0].forms[0] = { ...catalog.days[0].forms[0], readings };
  return catalog;
};
const addVerses = (catalog, keys) => {
  for (const key of keys) catalog.sources[0].verses[key] = 'Texto inventado ' + key + '.';
};

test('consulta: sem pacote, fora da cobertura e dia coberto', () => {
  const empty = { schemaVersion: 2, coverage: null, calendarCredit: '', sources: [], days: [] };
  assert.deepEqual(queryDay(empty, '2026-12-13'), { status: 'sem_pacote' });
  for (const date of ['2026-12-11', '2026-12-14', '2027-12-12']) {
    assert.deepEqual(show(copy(), date), { status: 'fora_da_cobertura', coverage: fictionalCatalog.coverage });
  }
  assert.equal(show(copy()).day.title, 'Celebração fictícia para teste do leitor');
});

test('o app nunca exibe um acervo marcado como fictício', () => {
  assert.deepEqual(queryDay(copy(), '2026-12-12'), { status: 'sem_pacote' });
});

test('texto só aparece com licença, aprovação, corte e numeração conferidos', () => {
  const cases = [
    (c) => { c.sources[0].approval = null; },
    (c) => { c.sources[0].license = { status: 'pendente' }; },
    (c) => { delete c.sources[0].license.evidence; },
  ];
  for (const mutate of cases) {
    const catalog = copy();
    mutate(catalog);
    assert.equal(form(catalog).completeness, 'referencias');
    assert.ok(form(catalog).readings.every((r) => r.paragraphs === null && r.source === null && r.reference));
  }
  const cut = change(copy(), 0, { cuts: [{ passage: 'Xt.1.5a', status: 'pendente' }] });
  assert.equal(form(cut).completeness, 'parcial');
  assert.equal(form(cut).readings[0].paragraphs, null);
  const numbering = change(copy(), 2, { numbering: { note: 'Numeração inventada', status: 'pendente' } });
  assert.equal(form(numbering).readings[2].paragraphs, null);
});

test('versículo ausente em execução não derruba o leitor nem mostra trecho pela metade', () => {
  const catalog = copy();
  delete catalog.sources[0].verses['Xt.1.2'];
  assert.equal(form(catalog).completeness, 'parcial');
  assert.equal(form(catalog).readings[0].paragraphs, null);
  assert.equal(form(catalog).readings[1].paragraphs.length, 1);
});

test('cada leitura usa a própria fonte, mesmo com chaves iguais', () => {
  const catalog = copy();
  const other = structuredClone(catalog.sources[0]);
  other.id = 'outra';
  other.edition = 'Outra edição fictícia';
  other.verses['Xt.3.1'] = 'Texto inventado da outra edição.';
  catalog.sources.push(other);
  change(catalog, 2, { sourceId: 'outra' });
  const [, psalm, gospel] = form(catalog).readings;
  assert.equal(psalm.source.id, 'ficticia');
  assert.equal(gospel.source.edition, 'Outra edição fictícia');
  assert.deepEqual(gospel.paragraphs, ['Texto inventado da outra edição.']);
  assert.doesNotThrow(() => validateCatalog(catalog));
});

test('lê os formatos de referência do lecionário', () => {
  for (const reference of ['Is 61,1-2a.10-11', 'Lc 1,46-48.49-50.53-54', '1Ts 5,16-24', '1 Cor 2,1-10a',
    'Is 61,1 (Lc 4,18)', 'Cf. Is 40,9', 'Nm 24,2-7.15-17a', 'Sl 24(25),4bc-5ab.6-7bc.8-9', 'Sl 84(85),8',
    'Mt 9,35–10,1.6-8', 'Is 52,13—53,12', 'Sl 84(85),9ab-10.11-12.13-14', 'Is 7,10-14; 8,10']) {
    assert.ok(parseReference(reference), reference);
  }
  assert.deepEqual(parseReference('Sl 24(25),4bc').psalmNumbers, [24, 25]);
  assert.equal(parseReference('Mt 9,35–10,1.6-8').ranges[1].start.chapter, 10);
  for (const reference of ['Is 61', 'Is 61:1-2', 'Is 61,5-2', 'Mt 10,1-9,5', 'Sl 24,1,2', '61,1', '']) {
    assert.equal(parseReference(reference), null, reference);
  }
});

test('recortes precisam reproduzir a referência, na ordem e sem sobra', () => {
  const wrong = [
    [['Xt.1.1'], ['Xt.1.3'], ['Xt.1.5a']],
    [['Xt.1.1-3'], ['Xt.1.5a'], ['Xt.1.3']],
    [['Xt.1.5a'], ['Xt.1.1-3']],
    [['Xt.1.1-3']],
  ];
  for (const paragraphs of wrong) {
    const cuts = paragraphs.flat().includes('Xt.1.5a') ? fictionalCatalog.days[0].forms[0].readings[0].cuts : [];
    assert.throws(() => validateCatalog(change(copy(), 0, { paragraphs, cuts })), /não correspondem à referência/);
  }
});

test('recorte que muda de capítulo', () => {
  const paragraphs = [['Xt.9.35-38'], ['Xt.10.1', 'Xt.10.6-8']];
  const catalog = change(copy(), 0, { reference: 'Teste 9,35–10,1.6-8', paragraphs, cuts: [] });
  addVerses(catalog, ['Xt.9.35', 'Xt.9.36', 'Xt.9.37', 'Xt.9.38', 'Xt.10.1', 'Xt.10.6', 'Xt.10.7', 'Xt.10.8']);
  assert.throws(() => validateCatalog(catalog), /fim de capítulo/);
  catalog.sources[0].chapterEnds = { 'Xt.9': 38 };
  assert.doesNotThrow(() => validateCatalog(catalog));
  for (const missing of [[['Xt.9.35-38'], ['Xt.10.6-8']], [['Xt.9.35'], ['Xt.10.1', 'Xt.10.6-8']],
    [['Xt.9.35-37'], ['Xt.10.1', 'Xt.10.6-8']]]) {
    assert.throws(() => validateCatalog(change(structuredClone(catalog), 0, { paragraphs: missing })), /não correspondem/);
  }
});

test('não aceita recorte de outro livro', () => {
  const catalog = change(copy(), 2, { paragraphs: [['Lc.3.1']] });
  addVerses(catalog, ['Lc.3.1']);
  assert.throws(() => validateCatalog(catalog), /não correspondem à referência/);
  const noted = change(catalog, 2, { numbering: { note: 'Outra numeração', status: 'conferido' } });
  assert.throws(() => validateCatalog(noted), /não são do livro/);
});

test('nenhum campo livre leva texto sem licença para dentro do app', () => {
  const long = 'Texto corrido que não pode entrar no pacote sem licença. '.repeat(4);
  const cases = [
    [(m) => { m.days[0].forms[0].readings[0].response = long; }, /deve ser uma referência/],
    [(m) => { m.days[0].forms[0].readings[0].reference = 'Is 61,1 (um trecho inteiro do texto)'; }, /referência não reconhecida/],
    [(m) => { m.days[0].forms[0].readings[0].reference = long; }, /passa de 90/],
    [(m) => { m.days[0].forms[0].readings[0].referenceStatus = 'a_conferir'; m.days[0].forms[0].readings[0].reference = 'Is 61,1 texto sem autorização'; }, /precisa ser uma citação sem texto/],
    [(m) => { m.days[0].forms[0].readings[0].text = long; }, /campo não reconhecido: text/],
    [(m) => { m.days[0].title = long; }, /passa de 120/],
    [(m) => { m.rascunho = long; }, /campo não reconhecido: rascunho/],
    [(m) => { m.days[0].forms[0].nota = long; }, /campo não reconhecido: nota/],
  ];
  for (const [mutate, message] of cases) {
    const value = manifest();
    mutate(value);
    assert.throws(() => validateForBundle(value), message);
  }
});

test('livros de um capítulo, sufixo do salmo e corte repetido', () => {
  assert.equal(parseReference('Fm 7-20').ranges[0].start.chapter, 1);
  assert.equal(parseReference('Jd 17.20b-25').ranges.length, 2);
  for (const reference of ['Sl 18B(19),8.9', 'Sl 18(19)B,8.9', 'Sl. 84(85),8']) assert.ok(parseReference(reference), reference);
  const cuts = [{ passage: 'Xt.1.5a', status: 'pendente' }, { passage: 'Xt.1.5a', status: 'conferido' }];
  const catalog = change(copy(), 0, { cuts });
  assert.throws(() => validateCatalog(catalog), /corte repetido/);
  assert.equal(form(catalog).readings[0].paragraphs, null);
});

test('acervo alterado à mão não derruba a consulta', () => {
  const noLicense = copy();
  delete noLicense.sources[0].license;
  assert.equal(form(noLicense).completeness, 'referencias');
  const noForms = copy();
  noForms.days[0].forms = [];
  assert.deepEqual(show(noForms), { status: 'sem_pacote' });
});

test('todo fragmento tem corte declarado, e todo corte tem fragmento', () => {
  assert.throws(() => validateCatalog(change(copy(), 0, { cuts: [] })), /fragmento sem corte declarado: Xt\.1\.5a/);
  const cuts = [{ passage: 'Xt.1.5a', status: 'conferido' }, { passage: 'Xt.1.2a', status: 'conferido' }];
  assert.throws(() => validateCatalog(change(copy(), 0, { cuts })), /corte sem recorte: Xt\.1\.2a/);
});

test('salmo com numeração dupla segue a numeração da edição', () => {
  const psalm = {
    canticle: false, reference: 'Sl 24(25),4bc-5ab', psalm: { vulgate: 24, hebrew: 25 },
    paragraphs: [['Ps.24.4bc'], ['Ps.24.5a', 'Ps.24.5b']],
    cuts: ['Ps.24.4bc', 'Ps.24.5a', 'Ps.24.5b'].map((passage) => ({ passage, status: 'conferido' })),
  };
  const vulgate = change(copy(), 1, psalm);
  vulgate.sources[0].books.Sl = 'Ps';
  addVerses(vulgate, ['Ps.24.4bc', 'Ps.24.5a', 'Ps.24.5b']);
  assert.doesNotThrow(() => validateCatalog(vulgate));
  assert.equal(form(vulgate).readings[1].paragraphs.length, 2);

  const hebrew = structuredClone(vulgate);
  hebrew.sources[0].psalmNumbering = 'hebrew';
  assert.throws(() => validateCatalog(hebrew), /não correspondem/);

  const bad = [
    [{ psalm: { vulgate: 24, hebrew: 24 } }, /numeração incompatível/],
    [{ psalm: undefined }, /numeração dupla do salmo/],
    [{ psalm: { vulgate: 25, hebrew: 26 } }, /não usa os números declarados/],
  ];
  for (const [fields, message] of bad) {
    const catalog = change(structuredClone(vulgate), 1, fields);
    assert.throws(() => validateCatalog(catalog), message);
  }
  assert.throws(() => validateCatalog(change(copy(), 1, { canticle: false })), /precisa declarar canticle/);
});

test('numeração diferente da edição exige explicação escrita', () => {
  const fields = { paragraphs: [['Xt.3.2']] };
  assert.throws(() => validateCatalog(change(copy(), 2, fields)), /não correspondem/);
  const note = { note: 'Nesta edição o versículo 1 é o 2.', status: 'conferido' };
  assert.doesNotThrow(() => validateCatalog(change(copy(), 2, { ...fields, numbering: note })));
  assert.throws(() => validateCatalog(change(copy(), 2, { ...fields, numbering: { note: ' ', status: 'conferido' } })), /explicação/);
});

test('todo salmo hebraico tem correspondente na outra numeração', () => {
  const found = new Set();
  for (let number = 1; number <= 150; number += 1) hebrewPsalms(number).forEach((h) => found.add(h));
  assert.equal(found.size, 150);
  assert.deepEqual(hebrewPsalms(151), []);
});

test('rejeita fonte repetida, sem evidência, aprovação malformada e texto corrompido', () => {
  const cases = [
    [(c) => { c.sources.push(structuredClone(c.sources[0])); }, /identificador repetido/],
    [(c) => { delete c.sources[0].license.evidence; }, /evidência da licença/],
    [(c) => { c.sources[0].approval = { by: ' ' }; }, /quem aprovou/],
    [(c) => { delete c.sources[0].approval; }, /aprovação/],
    [(c) => { c.sources[0].psalmNumbering = 'x'; }, /numeração dos salmos/],
    [(c) => { c.sources[0].verses['Xt.3.1'] = 'linha<br>outra'; }, /marcação/],
    [(c) => { c.schemaVersion = 1; }, /Versão de acervo/],
  ];
  for (const [mutate, message] of cases) {
    const catalog = copy();
    mutate(catalog);
    assert.throws(() => validateCatalog(catalog), message);
  }
});

test('manifesto do piloto: só referências, dois dias, sem texto', () => {
  assert.deepEqual(validateForBundle(manifest()), {
    coverage: { from: '2026-12-13', to: '2026-12-14' }, days: 2, forms: 2, readings: 9, withText: 0,
  });
  for (const date of ['2026-12-13', '2026-12-14']) {
    const query = queryDay(manifest(), date);
    assert.equal(query.status, 'dia');
    assert.equal(query.day.forms[0].completeness, 'referencias');
    assert.ok(query.day.forms[0].readings.every(({ paragraphs }) => paragraphs === null));
  }
  assert.equal(queryDay(manifest(), '2026-12-15').status, 'fora_da_cobertura');
});

test('importação grava só o que pode entrar no app', () => {
  const folder = mkdtempSync(join(tmpdir(), 'brisa-leituras-'));
  const out = join(folder, 'data.json');
  const file = (name, value) => {
    writeFileSync(join(folder, name), JSON.stringify(value));
    return join(folder, name);
  };
  assert.throws(() => importPackage(file('ficticio.json', copy()), { out }), /fictício/);
  const unapproved = { ...copy(), fictional: false };
  unapproved.sources[0].approval = null;
  assert.throws(() => importPackage(file('sem-aprovacao.json', unapproved), { out }), /aprovação/);
  assert.equal(importPackage(manifestPath, { out, dryRun: true }).days, 2);
  assert.equal(existsSync(out), false);
  importPackage(manifestPath, { out });
  assert.deepEqual(JSON.parse(readFileSync(out, 'utf8')), manifest());
  assert.throws(() => importPackage(file('quebrado.json', {}), { out }), /Versão/);
  assert.deepEqual(JSON.parse(readFileSync(out, 'utf8')), manifest());
});

test('linha de comando da importação: códigos 0, 1 e 2', () => {
  const script = fileURLToPath(new URL('./import-package.mjs', import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
  assert.equal(run(manifestPath, '--dry-run').status, 0);
  assert.match(run(manifestPath, '--dry-run').stdout, /9 leituras, 0 com texto e 9 só com referência/);
  assert.equal(run('nao-existe.json').status, 1);
  assert.equal(run().status, 2);
  assert.equal(run(manifestPath, '--forcar').status, 2);
  assert.equal(run(manifestPath, '--out', '--dry-run').status, 2);
});

test('o acervo de 2027 cobre todas as datas com texto integral e preserva os recortes conferidos', () => {
  const bundled = JSON.parse(readFileSync(new URL('../../src/liturgy/data.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateForBundle(bundled), {
    coverage: { from: '2026-11-29', to: '2027-11-27' }, days: 364, forms: 370, readings: 1196, withText: 1196,
  });
  for (const date of ['2026-12-13', '2026-12-14']) {
    const query = queryDay(bundled, date);
    assert.equal(query.status, 'dia');
    assert.ok(query.day.forms[0].readings.every(({ paragraphs }) => paragraphs?.length));
    assert.equal(query.day.forms[0].completeness, 'completa');
    assert.ok(query.day.forms[0].readings.find(({ source }) => source)?.source.credit.includes('Scriptura'));
  }
  const source = bundled.sources.find(({ id }) => id === 'figueiredo-scriptura-1950');
  assert.equal(Object.keys(source.verses).length, 6708);
  assert.equal(Object.keys(source.verseEvidence).length, 1112);
  assert.equal(source.chapterEnds['Ex.14'], 31);
  const coverage = { completa: 0, parcial: 0, referencias: 0 };
  for (const { date } of bundled.days) coverage[queryDay(bundled, date).day.forms[0].completeness] += 1;
  assert.deepEqual(coverage, { completa: 364, parcial: 0, referencias: 0 });
  const readingsFor = (date) => queryDay(bundled, date).day.forms[0].readings;
  assert.ok(readingsFor('2027-01-11').find(({ reference }) => reference === 'Mc 1,14-20')?.paragraphs);
  assert.ok(readingsFor('2027-03-19').find(({ reference }) => reference === 'Sl 88(89),2-3.4-5.27.29')?.paragraphs);
  assert.ok(readingsFor('2027-04-04').find(({ reference }) => reference === '1Jo 5,1-6')?.paragraphs);
  for (const [date, reference] of [
    ['2027-01-17', '1Cor 6,13c-15a.17-20'],
    ['2027-03-13', 'Sl 7,2-3.9bc-10.11-12'],
  ]) {
    assert.equal(queryDay(bundled, date).day.forms[0].completeness, 'completa');
    const reading = readingsFor(date).find((reading) => reading.reference === reference);
    assert.ok(reading.evidence.some(({ credit }) => credit.includes('Emendatio')));
  }
  const adventPsalm = readingsFor('2026-11-29').find(({ reference }) => reference === 'Sl 79(80),2ac.3b.15-16.18-19');
  assert.ok(adventPsalm.paragraphs[0].includes(source.verses['Sl.79.16']));
  assert.ok(adventPsalm.evidence.some(({ credit }) => credit.includes('Emendatio')));
  const adventReading = bundled.days.find(({ date }) => date === '2026-11-29').forms[0].readings[1];
  assert.deepEqual(adventReading.paragraphs.flat(),
    ['Sl.79.2a', 'Sl.79.2c', 'Sl.79.3b', 'Sl.79.15', 'Sl.79.16', 'Sl.79.18', 'Sl.79.19']);
  for (const [date, reference, excerpt, leaf] of [
    ['2027-02-08', 'Gn 1,1-19', /E assim se fez\./, 8],
    ['2027-02-28', 'Ex 20,1-17', /e o mar/, 86],
    ['2027-03-18', 'Gn 17,3-9', /o seu Deos/, 22],
    ['2027-03-27', 'Gn 1,1-2,2', /E assim se fez\./, 8],
    ['2027-06-25', 'Gn 17,1.9-10.15-22', /nas suas gerações\./, 22],
    ['2027-07-23', 'Ex 20,1-17', /e o mar/, 86],
  ]) {
    const reading = readingsFor(date).find((item) => item.reference === reference);
    assert.ok(reading.paragraphs.some((paragraph) => excerpt.test(paragraph)), date);
    const proof = reading.evidence.find(({ credit }) => credit.includes('Harrison, 1866'));
    assert.equal(proof?.reference, 'https://archive.org/details/bibliasagradacon00figu/page/n' + leaf);
  }
  const canticle = [
    ['2027-01-10', 'Is 12,2-3.4bcd.5-6'],
    ['2027-03-27', 'Is 12,2-3.4bcd.5-6'],
    ['2027-05-31', 'Cânt.: Is 12,2-3.4bcd.5-6'],
    ['2027-06-04', 'Is 12,2-3.4bcd.5-6'],
  ];
  for (const [date, reference] of canticle) {
    const reading = queryDay(bundled, date).day.forms.flatMap(({ readings }) => readings).find((reading) => reading.reference === reference);
    assert.ok(reading?.paragraphs.some((text) => text.includes(source.verses['Is.12.4bcd'])), date);
    assert.match(reading.source.credit, /Scriptura/);
  }
  assert.equal(queryDay(bundled, '2027-05-31').day.forms[0].completeness, 'completa');
  for (const [date, reference, fragment] of [
    ['2027-03-28', '1Cor 5,6b-8', '1Cor.5.6b'],
    ['2027-05-31', 'Rm 12,9-16b', 'Rm.12.16b'],
    ['2027-09-29', 'Ap 12,7-12a', 'Ap.12.12a'],
  ]) {
    const option = readingsFor(date).flatMap(({ relatedReferences }) => relatedReferences ?? [])
      .find((option) => option.reference === reference);
    assert.ok(option?.text?.paragraphs.some((text) => text.includes(source.verses[fragment])), reference);
    assert.match(option.text.source.credit, /Scriptura/);
  }
  const apparition = readingsFor('2027-10-12').find(({ reference }) => reference === 'Ap 12,1.5.13a.15-16a');
  for (const id of ['Ap.12.13a', 'Ap.12.16a']) {
    assert.ok(apparition.paragraphs.some((text) => text.includes(source.verses[id])), id);
  }
  assert.ok(readingsFor('2026-12-27').find(({ reference }) => reference === 'Sl 104(105),1b-2.3-4.5-6.8-9')?.paragraphs);
  const baptismForms = queryDay(bundled, '2027-01-10').day.forms;
  assert.equal(baptismForms[0].name, 'Forma do Brasil');
  assert.ok(baptismForms[0].readings.find(({ reference }) => reference === 'At 10,34-38')?.paragraphs.length);
  assert.equal(baptismForms[1].name, 'Forma de Portugal/EUA');
  assert.ok(baptismForms[1].readings.find(({ reference }) => reference === '1Jo 5,1-9')?.paragraphs.length);
  for (const date of ['2027-03-25', '2027-05-27']) {
    const psalm = readingsFor(date).find(({ reference }) => reference === 'Sl 115(116B),12-13.15-16bc.17-18');
    assert.match(psalm.paragraphs[0], /sou teu servo: Rompeste os meus laços/);
    assert.doesNotMatch(psalm.paragraphs[0], /filho da tua escrava/);
  }
  assert.ok(readingsFor('2027-01-03').find(({ reference }) => reference === 'Sl 71(72),1-2.7-8.10-11.12-13').paragraphs);
  assert.ok(readingsFor('2027-06-20').find(({ reference }) => reference === 'Mc 4,35-41').paragraphs);
  assert.ok(readingsFor('2026-12-12').find(({ reference }) => reference === 'Gl 4,4-7')?.paragraphs);
  const guadalupePsalm = readingsFor('2026-12-12').find(({ kind }) => kind === 'psalm');
  assert.match(guadalupePsalm.paragraphs[0], /^Cantai ao Senhor/);
  assert.ok(guadalupePsalm.evidence.some(({ credit }) => credit.includes('Emendatio')));
  const christmasEve = queryDay(bundled, '2026-12-24').day.forms[0];
  assert.equal(christmasEve.name, 'Missa da manhã');
  assert.ok(christmasEve.readings.find(({ kind }) => kind === 'psalm').paragraphs);
  const forms = queryDay(bundled, '2027-03-15').day.forms;
  assert.deepEqual(forms.map(({ id }) => id), ['dia', 'facultativas-da-semana']);
  assert.equal(forms[1].readings.at(-1).reference, 'Jo 11,1-45');
  const short = readingsFor('2027-02-02').at(-1).relatedReferences;
  assert.deepEqual(short.map(({ reference, label }) => ({ reference, label })), [{ reference: 'Lc 2,22-32', label: 'Forma breve' }]);
  assert.ok(short[0].text?.paragraphs.length);
  const combined = readingsFor('2027-03-01').find(({ kind }) => kind === 'psalm');
  assert.equal(combined.reference, 'Sl 41(42),2.3;Sl 42(43),3.4');
  assert.equal(combined.response, 'R. 41[42],3');
  assert.equal(combined.paragraphs.length, 2);
  const corrupt = structuredClone(bundled);
  corrupt.days.find(({ date }) => date === '2027-03-01').forms[0].readings[1].paragraphs.reverse();
  assert.throws(() => validateForBundle(corrupt), /recortes não correspondem/);
  assert.equal(queryDay(bundled, '2027-11-28').status, 'fora_da_cobertura');
  assert.doesNotThrow(() => validateForBundle(bundled, bundled.coverage));
  const vigil = queryDay(bundled, '2027-03-27').day.forms[0];
  assert.equal(vigil.name, 'Vigília Pascal na Noite Santa');
  assert.equal(vigil.readings.length, 17);
  assert.equal(vigil.readings[4].reference, 'Ex 14,15-15,1');
  assert.match(vigil.readings[4].title, /obrigatória/);
  assert.ok(vigil.readings[4].paragraphs);
  assert.ok(vigil.readings.at(-1).paragraphs);
  const creation = vigil.readings[0].relatedReferences[0];
  assert.equal(creation.reference, 'Gn 1,1.26-31a');
  assert.ok(creation.text?.paragraphs.length);
  const baptismPsalms = vigil.readings[13].relatedReferences.filter(({ reference }) =>
    ['Is 12,2-3.4bcd.5-6', 'Sl 50(51),12-13.14-15.18-19'].includes(reference));
  assert.deepEqual(baptismPsalms.map(({ condition }) => condition), ['Quando há batismos', 'Quando há batismos']);
  assert.ok(baptismPsalms.every(({ text }) => text?.paragraphs.length));
  assert.equal(vigil.readings.at(-1).reference, 'Mc 16,1-7');
  assert.equal(queryDay(bundled, '2027-10-12').day.forms[0].readings[1].reference,
    'Sl 44(45),11-12a.12b-13.14-15a.15b-16');
});

test('o complemento do santoral corrige referências e inclui alternativas preservando a forma principal', () => {
  const bundled = JSON.parse(readFileSync(new URL('../../src/liturgy/data.json', import.meta.url), 'utf8'));
  const day = (date) => queryDay(bundled, date).day;
  const andrew = day('2026-11-30');
  assert.equal(andrew.title, 'Santo André, Apóstolo');
  assert.equal(andrew.forms[0].completeness, 'completa');
  assert.ok(andrew.forms[0].readings[0].paragraphs);
  assert.ok(andrew.forms[0].readings[1].paragraphs);
  assert.ok(andrew.forms[0].readings[2].paragraphs);
  assert.deepEqual(andrew.forms[0].readings.map(({ reference }) => reference),
    ['Rm 10,9-18', 'Sl 18(19A),2-3.4-5', 'Mt 4,18-22']);
  assert.equal(day('2026-12-03').forms[0].readings[0].reference, 'Is 26,1-6');
  for (const [date, reference] of [['2027-02-07', 'Jó 7,1-4.6-7'], ['2027-06-20', 'Jó 38,1.8-11']]) {
    const reading = day(date).forms[0].readings[0];
    assert.equal(reading.reference, reference);
    assert.ok(reading.paragraphs);
  }
  const palmSunday = day('2027-03-21').forms[0].readings.at(-1);
  assert.equal(palmSunday.reference, 'Mc 14,1-15,47');
  assert.ok(palmSunday.relatedReferences.some(({ label, reference }) => label === 'Forma breve' && reference === 'Mc 15,1-39'));
  const family = day('2026-12-27').forms;
  assert.deepEqual(family.map(({ id }) => id), ['dia', 'forma-alternativa']);
  assert.ok(family[0].readings[0].paragraphs);
  assert.equal(family[1].readings[0].reference, 'Eclo 3,3-7.14-17a');
  assert.ok(family.every(({ completeness }) => completeness === 'completa'));
  assert.ok(family[1].readings[0].paragraphs);
  assert.deepEqual(family[0].readings.at(-1).paragraphs, family[1].readings.at(-1).paragraphs);
  const pentecost = day('2027-05-16').forms[0].readings;
  assert.ok(pentecost[0].paragraphs);
  assert.ok(pentecost.some((r) => r.relatedReferences?.some(({ reference }) => reference === 'Gl 5,16-25')));
  const alternative = pentecost.at(-1).relatedReferences.find(({ reference }) => reference === 'Jo 15,26-27;16,12-15');
  assert.ok(alternative.text?.paragraphs.length);
  assert.ok(alternative.text.evidence.some(({ credit }) => credit.includes('Emendatio')));
});

test('as cinco missas de Natal têm texto integral e preservam créditos e limites dos recortes', () => {
  const catalog = JSON.parse(readFileSync(new URL('../../src/liturgy/data.json', import.meta.url), 'utf8'));
  const eve = queryDay(catalog, '2026-12-24').day.forms;
  assert.deepEqual(eve.map(({ name }) => name), ['Missa da manhã']);
  assert.equal(eve[0].completeness, 'completa');
  assert.ok(eve[0].readings.every(({ paragraphs }) => paragraphs?.length));
  const forms = queryDay(catalog, '2026-12-25').day.forms;
  assert.deepEqual(forms.map(({ id }) => id), ['dia', 'natal-vigilia', 'natal-noite', 'natal-aurora']);
  assert.deepEqual(forms.map(({ readings }) => readings.filter(({ paragraphs }) => paragraphs).map(({ reference }) => reference)),
    [['Is 52,7-10', 'Sl 97(98),1.2-3ab.3cd-4.5-6', 'Hb 1,1-6', 'Jo 1,1-18'],
      ['Is 62,1-5', 'Sl 88(89),4-5.16-17.27.29', 'At 13,16-17.22-25', 'Mt 1,1-25'],
      ['Is 9,1-6', 'Sl 95(96),1-2a.2b-3.11-12.13', 'Tt 2,11-14', 'Lc 2,1-14'],
      ['Is 62,11-12', 'Sl 96(97),1.6.11-12', 'Tt 3,4-7', 'Lc 2,15-20']]);
  assert.ok(forms.every(({ completeness }) => completeness === 'completa'));
  assert.match(forms[2].readings[1].paragraphs[0], /^Cantai ao Senhor/);
  assert.doesNotMatch(forms[2].readings[1].paragraphs[0], /Quando se edificava a casa/);
  assert.ok(forms[3].readings[2].evidence.some(({ credit }) => credit.includes('Emendatio')));
  const badNumbering = structuredClone(catalog);
  const advent = badNumbering.days.find(({ date }) => date === '2026-12-25').forms[2].readings[0];
  assert.equal(advent.numbering.reference, 'Is 9,2-7');
  advent.numbering.reference = 'Is 9,1-6';
  assert.throws(() => validateForBundle(badNumbering), /numeração documentada/);
  assert.ok(forms[0].readings[0].evidence.some(({ credit }) => credit.includes('1950')));
  for (const [date, book, edition] of [['2027-07-10', /^Gn /, /Portuguesa Mundial/], ['2027-06-01', /^Tb /, /Septuaginta/], ['2027-02-18', /^Est /, /Vetus Latina/]]) {
    const reading = queryDay(catalog, date).day.forms[0].readings[0];
    assert.match(reading.reference, book);
    assert.ok(reading.paragraphs?.length);
    assert.match(reading.source.edition, edition);
  }
  const short = queryDay(catalog, '2027-07-11').day.forms[0].readings[2].relatedReferences[0];
  assert.equal(short.reference, 'Ef 1,3-10');
  assert.ok(short.text.paragraphs.length);
  const briefMark = queryDay(catalog, '2027-06-27').day.forms[0].readings.at(-1).relatedReferences[0];
  assert.equal(briefMark.reference, 'Mc 5,21-24.35b-43');
  assert.ok(briefMark.text?.paragraphs.length);
  const brief = forms[1].readings.at(-1).relatedReferences[0];
  assert.equal(brief.reference, 'Mt 1,18-25');
  assert.ok(brief.text?.paragraphs.length);
  const gospel = queryDay(catalog, '2026-12-05').day.forms[0].readings.at(-1);
  assert.equal(gospel.reference, 'Mt 9,35-10,1.6-8');
  assert.ok(gospel.paragraphs);
  const notation = catalog.days.find(({ date }) => date === '2027-11-11').forms[0].readings[1];
  assert.equal(notation.reference, 'Sl 118(119),89,90.91.130.135.175');
  assert.equal(notation.normalizedReference, 'Sl 118(119),89.90.91.130.135.175');
  assert.ok(notation.paragraphs.length);
  const changedVerse = structuredClone(catalog);
  changedVerse.days.find(({ date }) => date === '2027-11-11').forms[0].readings[1].normalizedReference = 'Sl 118(119),89.90.91.130.135.176';
  assert.throws(() => validateForBundle(changedVerse), /normalização alterou/);
});

test('acervo editorial reúne partes inteiras, valida a numeração e conserva os créditos', () => {
  const catalog = JSON.parse(readFileSync(new URL('../../src/liturgy/data.json', import.meta.url), 'utf8'));
  const form = (date) => queryDay(catalog, date).day.forms[0];
  const merged = catalog.days.find(({ date }) => date === '2026-12-02').forms[0].readings[1];
  assert.equal(merged.reference, 'Sl 22(23),1-3a.3b-4.5.6');
  assert.ok(merged.paragraphs.flat().includes('Sl.22.3ab'));
  const reunited = catalog.sources[0].verses['Sl.22.3ab'];
  assert.ok(reunited && form('2026-12-02').readings[1].paragraphs[0].includes(reunited));
  const psalm = catalog.days.find(({ date }) => date === '2027-04-11').forms[0].readings[1];
  assert.equal(psalm.numbering.reference, 'Sl 4,2.4.6-7.9-10');
  assert.ok(form('2027-04-11').readings[1].paragraphs);
  const joel = catalog.days.find(({ date }) => date === '2027-10-09').forms[0].readings[0];
  assert.equal(joel.reference, 'Jl 4,12-21');
  assert.equal(joel.numbering.reference, 'Jl 3,12-21');
  const christmas = queryDay(catalog, '2026-12-25').day.forms;
  assert.ok(christmas[2].readings.at(-1).paragraphs);
  assert.ok(christmas[3].readings.at(-1).paragraphs);
  const unrelatedCredit = structuredClone(catalog);
  unrelatedCredit.sources[0].verseEvidence['Tt.3.5'].reference =
    unrelatedCredit.sources[0].verseEvidence['Tt.3.5'].reference.replace('/3.json', '/2.json');
  assert.throws(() => validateForBundle(unrelatedCredit), /edição de origem inválida/);
  const passion = catalog.days.find(({ date }) => date === '2027-03-21').forms[0].readings.at(-1);
  assert.ok(passion.paragraphs.flat().includes('Mc.15.27'));
  assert.ok(!passion.paragraphs.flat().includes('Mc.15.28'));
  assert.ok(passion.paragraphs.flat().includes('Mc.15.29'));
  assert.ok(passion.relatedReferences[0].paragraphs);
  const canticle = catalog.days.find(({ date }) => date === '2027-06-05').forms[0].readings[1];
  assert.equal(canticle.normalizedReference, '1Sm 2,1.4-5.6-7.8abcd');
  assert.equal(parseReference(canticle.reference), null);
  const feb = form('2027-02-12').readings.at(-1);
  assert.equal(feb.reference, 'Mt 9,14-15');
  assert.ok(feb.paragraphs?.length);
  assert.match(feb.source.credit, /Emendatio/);
  const jul = form('2027-07-30').readings[1];
  assert.match(jul.reference, /^Sl 80/);
  assert.ok(jul.paragraphs?.length);
  assert.match(jul.source.credit, /Portuguesa Mundial/);
});

test('a marca gráfica exige a mesma edição, o texto literal e a ausência de achados materiais', () => {
  const raw = 'Texto, de teste.';
  const digest = createHash('sha256').update(raw).digest('hex');
  const issue = { motivo: 'vírgula solta', trecho: 'Texto,' };
  const document = { epub_sha256: digest, itens: [{ chave: 'Lc.1.1', sha256: digest, motivos: [issue] }] };
  const entry = indexGraphicAnnotations(document, digest).get('Lc.1.1');
  const graphic = { ...issue, classe: 'leve', bloqueia: false };
  assert.equal(keepsGraphicMarks(entry, raw, [graphic]), true);
  assert.equal(keepsGraphicMarks(entry, 'Texto de teste.', [graphic]), false);
  assert.equal(keepsGraphicMarks(entry, raw, [graphic, { ...graphic, classe: 'falta' }]), false);
  assert.equal(keepsGraphicMarks(entry, raw, [{ ...graphic, fromPrint: true }]), false);
  assert.throws(() => indexGraphicAnnotations(document, 'outra edição'), /outro EPUB/);
});

test('a correção de digitalização exige igualdade literal e preserva os recortes', () => {
  const proof = { edition: 'Edição de teste', credit: 'Crédito de teste', reference: 'https://archive.org/details/fixture/page/n2' };
  const approved = new Map([
    ['Lc.2.13', { id: 'Lc.2.13', antes: 'Antes. do fim', depois: 'Antes do fim', volume: 10, pagina: '3', proof }],
    ['Lc.2.14', { id: 'Lc.2.14', antes: 'Outra frase', depois: 'Nova frase', volume: 10, pagina: '3', proof }],
  ]);
  const source = { verses: { 'Lc.2.13': 'Antes. do fim', 'Lc.2.13a': 'Antes.', 'Lc.2.14': 'Outra  frase' } };
  const result = applyDigitization(source, { corrections: approved });
  assert.equal(source.verses['Lc.2.13'], 'Antes do fim');
  assert.equal(source.verses['Lc.2.13a'], 'Antes.');
  assert.equal(source.verses['Lc.2.14'], 'Outra  frase');
  assert.deepEqual(source.verseEvidence['Lc.2.13'], proof);
  assert.equal(result.applied.length, 1);
  assert.equal(result.conflicts.length, 2);
  assert.equal(applyDigitization(source, { corrections: approved }).applied.length, 0);
});
