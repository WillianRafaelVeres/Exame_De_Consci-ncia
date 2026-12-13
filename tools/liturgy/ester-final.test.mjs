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

test('o acervo preserva a única referência pendente e todas as opções têm texto offline', () => {
  const summary = validateForBundle(data, data.coverage);
  assert.equal(summary.days, 364);
  assert.equal(summary.forms, 370);
  assert.equal(summary.withText, 1195);
  for (const date of data.days) for (const form of resolveDay(date, data.sources).forms) {
    const pending = date.date === '2027-01-12' && form.id === 'dia';
    assert.equal(form.completeness, pending ? 'parcial' : 'completa', date.date + ' · ' + form.id);
    for (const read of form.readings) {
      if (pending && read.reference === 'Mc 1,21-28') {
        assert.equal(read.paragraphs, null);
      } else {
        assert.ok(read.source?.credit, date.date + ' · ' + read.reference);
      }
      for (const variant of read.relatedReferences ?? []) assert.ok(variant.text?.paragraphs?.length, date.date + ' · ' + variant.reference);
    }
  }
});
