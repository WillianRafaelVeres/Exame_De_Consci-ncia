import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { resolveDay } from '../../src/liturgy/catalog.ts';
import { fictionalCatalog } from './fixture.mjs';
import { validateCatalog, validateForBundle } from './validate.mjs';

const copy = () => structuredClone(fictionalCatalog);

test('acervo empacotado passa na validação estrutural', () => {
  const bundled = JSON.parse(readFileSync(new URL('../../src/liturgy/data.json', import.meta.url), 'utf8'));
  assert.doesNotThrow(() => validateForBundle(bundled));
});

test('reúne verso, intervalo e fragmento sem perder a divisão dos parágrafos', () => {
  const { sources, days, coverage } = fictionalCatalog;
  const { verses } = sources[0];
  const { forms } = resolveDay(days[0], sources);
  assert.deepEqual(forms[0].readings[0].paragraphs, [
    [verses['Xt.1.1'], verses['Xt.1.2'], verses['Xt.1.3']].join(' '),
    verses['Xt.1.5a'],
  ]);
  assert.equal(forms[1].readings[2].paragraphs[0], verses['Xt.3.2']);
  assert.equal(forms[0].completeness, 'completa');
  assert.deepEqual(validateCatalog(fictionalCatalog, coverage), { coverage, days: 2, forms: 3, readings: 9, withText: 9 });
});

test('aponta qual referência e formulário perderiam um versículo no interior do intervalo', () => {
  const broken = copy();
  delete broken.sources[0].verses['Xt.1.2'];
  assert.throws(() => validateCatalog(broken), /2026-12-12 · dia · Teste 1,1–3.5a · Versículo ausente ou vazio: Xt\.1\.2/);
});

test('rejeita um fragmento ausente e um recorte invertido', () => {
  const broken = copy();
  delete broken.sources[0].verses['Xt.1.5a'];
  assert.throws(() => validateCatalog(broken), /Versículo ausente ou vazio: Xt\.1\.5a/);
  broken.days[0].forms[0].readings[0].paragraphs = [['Xt.1.3-1']];
  assert.throws(() => validateCatalog(broken), /Recorte inválido: Xt\.1\.3-1/);
});

test('rejeita datas faltantes, duplicadas ou fora do intervalo', () => {
  const broken = copy();
  const last = broken.days.pop();
  assert.throws(() => validateCatalog(broken), /2026-12-13 está ausente/);
  broken.days.push(broken.days[0]);
  assert.throws(() => validateCatalog(broken), /data duplicada/);
  broken.days[1] = { ...last, date: '2026-12-14' };
  assert.throws(() => validateCatalog(broken), /fora da cobertura declarada/);
});

test('rejeita data inexistente e detecta o dia bissexto que falta', () => {
  const broken = copy();
  broken.coverage = { from: '2028-02-28', to: '2028-03-01' };
  broken.days[0].date = '2028-02-28';
  broken.days[1].date = '2028-02-30';
  assert.throws(() => validateCatalog(broken), /Dia do acervo deve ser uma data válida/);
  broken.days[1].date = '2028-03-01';
  assert.throws(() => validateCatalog(broken), /2028-02-29 está ausente/);
  broken.days.push({ ...broken.days[0], date: '2028-02-29' });
  assert.equal(validateCatalog(broken).days, 3);
});

test('rejeita formulários repetidos, ausência de salmo e créditos em branco', () => {
  const broken = copy();
  const [first, second] = broken.days[0].forms;
  second.id = first.id;
  assert.throws(() => validateCatalog(broken), /formulário duplicado/);
  second.id = 'diferente';
  first.readings = first.readings.filter(({ kind }) => kind !== 'psalm');
  assert.throws(() => validateCatalog(broken), /sequência incompleta/);
  broken.calendarCredit = '  ';
  assert.throws(() => validateCatalog(broken), /Crédito do calendário/);
  broken.sources[0].credit = '  ';
  assert.throws(() => validateCatalog(broken), /crédito da edição/);
});

test('exige a cobertura completa quando o intervalo de entrega é informado', () => {
  const empty = { schemaVersion: 2, coverage: null, days: [], sources: [] };
  assert.deepEqual(validateCatalog(empty), { coverage: null, days: 0, forms: 0, readings: 0, withText: 0 });
  assert.throws(() => validateCatalog(empty, fictionalCatalog.coverage), /não tem cobertura/);
  assert.throws(() => validateCatalog(fictionalCatalog, { from: '2026-12-12', to: '2026-12-14' }), /não inclui todo o intervalo/);
});
