import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { parseReference, passagesMatchReference } from '../../src/liturgy/catalog.ts';
import { validateForBundle } from './validate.mjs';

const sourceId = 'figueiredo-scriptura-1950';
const legal = 'https://scriptura.fsspx.org/pt/aviso-legal';
const source = {
  id: sourceId,
  edition: 'Pe. Antônio Pereira de Figueiredo · Editôra das Américas, 1950',
  credit: 'Texto bíblico da Vulgata em tradução de Pe. Antônio Pereira de Figueiredo, Editôra das Américas, 1950, com ortografia atualizada. Digitalização do Scriptura (scriptura.fsspx.org), EPUB farinha v1.18. Tradução histórica distinta da edição oficial da CNBB.',
  psalmNumbering: 'vulgate',
  license: { status: 'dominio_publico', evidence: 'Reutilização do texto via EPUB com crédito ao Scriptura e à edição de origem. ' + legal, checkedOn: '2026-12-12' },
  approval: { by: 'Rafael (integração deste lote)', on: '2026-12-12' },
  verses: {},
};

const roles = { reading: ['primeira_leitura', 'segunda_leitura'], psalm: ['salmo'], gospel: ['evangelho'] };
const knownOcr = new Set(['Is.61.10', 'Lc.1.48', 'Jo.1.22', 'Jo.1.27']);
const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
const args = process.argv.slice(2);
assert.ok(args.length === 2 || (args.length === 3 && args[2] === '--write'),
  'Uso: node tools/liturgy/import-figueiredo.mjs LOTE_13_14 LOTE_SEGUINTE [--write]');
const file = new URL('../../src/liturgy/data.json', import.meta.url);
const catalog = read(file);
const incoming = args.slice(0, 2).map(read).flatMap((lot) => {
  const edition = lot.edicao_e_credito;
  assert.ok(edition.edicao_base.includes('1950') && edition.fonte_digital.includes('farinha.epub v1.18') &&
    edition.licenca_reuso.includes(legal), 'Edição ou proveniência diferente do lote auditado.');
  return lot.dias;
});

assert.equal(new Set(incoming.map(({ data }) => data)).size, 8);
const withheld = [];
for (const { data, leituras } of incoming) {
  const day = catalog.days.find(({ date }) => date === data);
  assert.ok(day && day.forms.length === 1, 'Formulário da data não identificado: ' + data);
  for (const item of leituras) {
    const parsed = parseReference(item.referencia_olm);
    const match = day.forms[0].readings.find((reading) =>
      roles[reading.kind]?.includes(item.papel) && parsed &&
      JSON.stringify(parseReference(reading.reference)) === JSON.stringify(parsed));
    const omit = (reason) => withheld.push({ data, reference: item.referencia_olm, reason });
    if (!match) { omit('referência diferente da que já foi conferida no app'); continue; }
    if (parsed.ranges.some(({ start, end }) => start.parts || end.parts)) {
      omit('recorte parcial; o EPUB contém apenas versículos inteiros');
      continue;
    }
    if (item.versiculos_ausentes.length || item.versiculos.length !== item.total_versiculos ||
        (match.psalm && item.mapeamento_salmo?.salmo_vulgata_figueiredo !== match.psalm.vulgate)) {
      omit('versículo faltante ou numeração divergente');
      continue;
    }
    const verses = item.versiculos.map(({ capitulo, versiculo, texto }) => [
      parsed.book + '.' + capitulo + '.' + versiculo, typeof texto === 'string' ? texto.trim() : '',
    ]);
    const suspicious = verses.some(([id, text]) => !text || knownOcr.has(id) ||
      /[<>�\[\]]|&#?[a-z0-9]+;|\([^)]*\d\s*,|\b(?:man-to|pôs to)\b|^Salmo\b/i.test(text) ||
      /\.\s+[a-zà-ú]/.test(text));
    if (suspicious) { omit('ruído de OCR ou elemento editorial a conferir'); continue; }
    const passages = verses.map(([id]) => id);
    const candidate = { ...match, sourceId, paragraphs: [passages] };
    if (!passagesMatchReference(candidate, parsed, source, match.psalm?.vulgate)) {
      omit('versículos não correspondem exatamente à referência');
      continue;
    }
    for (const [id, text] of verses) {
      if (Object.hasOwn(source.verses, id)) assert.equal(source.verses[id], text, 'Versículo divergente entre lotes: ' + id);
      source.verses[id] = text;
    }
    Object.assign(match, candidate);
  }
}

catalog.sources = [...catalog.sources.filter(({ id }) => id !== sourceId), source];
const summary = validateForBundle(catalog);
assert.ok(summary.withText > 0);
console.log(JSON.stringify({ ...summary, verses: Object.keys(source.verses).length, withheld }, null, 2));
if (args.includes('--write')) {
  const { days, ...envelope } = catalog;
  const header = JSON.stringify(envelope, null, 2).replace(/\n\}$/, ',');
  writeFileSync(file, header + '\n  "days": [\n' + days.map((day) => '    ' + JSON.stringify(day)).join(',\n') + '\n  ]\n}\n');
}
