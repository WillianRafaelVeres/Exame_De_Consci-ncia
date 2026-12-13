import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parseReference, resolveDay } from '../../src/liturgy/catalog.ts';
import { validateForBundle } from './validate.mjs';

const data = JSON.parse(readFileSync(new URL('../../src/liturgy/data.json', import.meta.url), 'utf8'));
const reference = 'Est 4,17n.p-r.aa-bb.gg-hh';
const day = data.days.find(x => x.date === '2027-02-18');
const reading = day.forms[0].readings[0];

test('Ester preserva os oito incisos da abreviação litúrgica', () => {
  assert.deepEqual(parseReference(reference), parseReference('Est 4,17n.17p.17q.17r.17aa.17bb.17gg.17hh'));
  assert.equal(parseReference('Est 4,17n.p-r.aa-bb.gg-zz'), null);
  assert.equal(reading.reference, reference);
  assert.deepEqual(reading.paragraphs.flat(), ['17n', '17p', '17q', '17r', '17aa', '17bb', '17gg', '17hh'].map(x => 'Est.4.' + x));
  assert.equal(resolveDay(day, data.sources).forms[0].readings[0].paragraphs.length, 3);
});

test('todos os formulários e opções têm texto offline e crédito', () => {
  const summary = validateForBundle(data, data.coverage);
  assert.equal(summary.days, 364);
  assert.equal(summary.forms, 370);
  assert.equal(summary.readings, 1196);
  assert.equal(summary.withText, 1196);
  let options = 0;
  for (const date of data.days) for (const form of resolveDay(date, data.sources).forms) {
    assert.equal(form.completeness, 'completa', date.date + ' · ' + form.id);
    for (const read of form.readings) {
      assert.ok(read.source?.credit, date.date + ' · ' + read.reference);
      for (const variant of read.relatedReferences ?? []) {
        assert.ok(variant.text?.paragraphs?.length && variant.text.source?.credit,
          date.date + ' · ' + variant.reference);
        options++;
      }
    }
  }
  assert.equal(options, 34);
});

test('Marcos em 12 de janeiro começa no inciso 21b identificado pela Diocese', () => {
  const day = data.days.find(({ date }) => date === '2027-01-12');
  const gospel = day.forms[0].readings.at(-1);
  assert.equal(gospel.reference, 'Mc 1,21b-28');
  assert.equal(gospel.referenceSource, 'https://diocesedeuberlandia.org.br/liturgia/2027-01-12/');
  assert.equal(gospel.paragraphs.flat()[0], 'Mc.1.21b');
  assert.equal(gospel.paragraphs.flat().at(-1), 'Mc.1.28');
  assert.match(resolveDay(day, data.sources).forms[0].readings.at(-1).source.credit, /Emendatio/);
});
