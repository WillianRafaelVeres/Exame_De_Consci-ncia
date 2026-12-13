import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { verseKey } from '../../src/liturgy/catalog.ts';

const baseCommit = 'f4fdb79';
const read = (path, basename) => JSON.parse(readFileSync(resolve(path, basename), 'utf8'));
const canonicalId = (id) => id.replace(/^Jó\./, 'Job.');
const letters = (text) => text.replace(/[\p{P}\p{Z}\s]/gu, '');
const edition = 'Figueiredo · Editôra das Américas, 1950';
const credit = 'Transcrição cotejada com o fac-símile da edição Figueiredo de 1950, via Internet Archive.';

export function readDigitization(path, facsimiles) {
  const checkpoint = read(path, 'checkpoint.json');
  assert.equal(checkpoint.app_lido, baseCommit);
  assert.equal(checkpoint.final, true);
  const declined = read(path, 'nao_aplicar.json');
  const unresolved = new Set([...checkpoint.inconclusivos, ...checkpoint.pendentes].map(({ chave }) => canonicalId(chave)));
  const notApproved = [...declined, ...checkpoint.inconclusivos, ...checkpoint.pendentes];
  const fidelity = new Map(declined.filter(({ chave, categoria, antes, depois }) =>
    !unresolved.has(canonicalId(chave)) && categoria === 'fiel_ao_impresso' && antes?.trim() && depois == null)
    .map((row) => [canonicalId(row.chave), row]));
  const blocked = new Set(notApproved.map(({ chave }) => canonicalId(chave)));
  const volumeLinks = new Map();
  for (const { volume, imagem } of facsimiles) {
    const root = /^https:\/\/archive\.org\/details\/[^/]+(?=\/page\/n\d+$)/.exec(imagem ?? '')?.[0];
    if (!root) continue;
    assert.ok(!volumeLinks.has(volume) || volumeLinks.get(volume) === root, 'Fac-símiles diferentes para o volume ' + volume);
    volumeLinks.set(volume, root);
  }
  const corrections = new Map();
  const rejected = [];
  for (const part of ['01_correcoes_no_app.json', '02_correcoes_demais.json']) {
    const document = read(path, part);
    assert.equal(document.app_lido, baseCommit);
    assert.match(document.fonte.edicao, /Figueiredo.*Editôra das Américas.*1950/);
    assert.match(document.fonte.pagina, /imagem n \+ 1/);
    for (const row of document.itens) {
      const id = canonicalId(row.chave);
      const page = /^([1-9]\d{0,3})(?:-([1-9]\d{0,3}))?$/.exec(row.pagina);
      const root = volumeLinks.get(row.volume);
      const ineligible = blocked.has(id) || !verseKey.test(id) || /[a-z]$/.test(id) || !root || !page ||
        (page[2] && Number(page[2]) !== Number(page[1]) + 1) || !['erro_confirmado', 'so_pontuacao'].includes(row.categoria) ||
        typeof row.antes !== 'string' || typeof row.depois !== 'string' || !row.mudanca?.trim() ||
        !row.antes.trim() || !row.depois.trim() || row.antes === row.depois ||
        /[<>\uFFFD]|&#?[a-z0-9]+;/i.test(row.depois) ||
        (row.categoria === 'so_pontuacao' && letters(row.antes) !== letters(row.depois));
      if (ineligible) {
        rejected.push({ id, volume: row.volume, page: row.pagina, reason: 'correção sem metadado ou correspondência suficiente' });
        continue;
      }
      assert.ok(!corrections.has(id), 'Correção duplicada: ' + id);
      corrections.set(id, { ...row, id, part,
        proof: { edition, credit, reference: root + '/page/n' + (Number(page[1]) - 1) } });
    }
  }
  return { corrections, blocked, rejected, fidelity };
}

export function applyDigitization(source, digitization) {
  const applied = [];
  const conflicts = [];
  const excerpts = new Map();
  for (const id of Object.keys(source.verses)) {
    const whole = id.replace(/[a-z]+$/, '');
    if (whole === id) continue;
    const group = excerpts.get(whole) ?? [];
    group.push(id);
    excerpts.set(whole, group);
  }
  for (const row of digitization.corrections.values()) {
    const record = { id: row.id, part: row.part, volume: row.volume, page: row.pagina, reference: row.proof.reference };
    if (Object.hasOwn(source.verses, row.id)) {
      if (source.verses[row.id] === row.antes) {
        source.verses[row.id] = row.depois;
        (source.verseEvidence ??= {})[row.id] ??= row.proof;
        applied.push({ ...record, passage: row.id });
      } else if (source.verses[row.id] !== row.depois) {
        conflicts.push({ ...record, reason: 'versículo existente difere literalmente do campo antes' });
      }
    }
    for (const id of excerpts.get(row.id) ?? []) {
      if (source.verses[id] === row.antes) {
        source.verses[id] = row.depois;
        (source.verseEvidence ??= {})[id] ??= row.proof;
        applied.push({ ...record, passage: id });
      } else if (!row.depois.includes(source.verses[id])) {
        conflicts.push({ ...record, passage: id, reason: 'fragmento existente exige cotejo do recorte' });
      }
    }
  }
  return { applied, conflicts };
}
