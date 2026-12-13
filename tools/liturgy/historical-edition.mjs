import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { verseKey } from '../../src/liturgy/catalog.ts';
import { suspiciousVerse } from './figueiredo-epub.mjs';

const id = 'pt-figueiredo-1791';
const digest = '8435da9ba243eca1251df73442fc308c8ef133be0c02f5e0de8bb2c42dbb94c8';
const base = 'https://emendatio.reverdin.eu/';
const books = new Map([
  'Gn:GEN Ex:EXO Lv:LEV Nm:NUM Dt:DEU Js:JOS Jz:JDG Rt:RUT 1Sm:1SA 2Sm:2SA 1Rs:1KI 2Rs:2KI 1Cr:1CH 2Cr:2CH',
  'Esd:EZR Ne:NEH Tb:TOB Jt:JDT Est:ESG Job:JOB Sl:PSA Pr:PRO Ecl:ECC Ct:SNG Sb:WIS Eclo:SIR Is:ISA Jr:JER',
  'Lm:LAM Br:BAR Ez:EZK Dn:DAG Os:HOS Jl:JOL Am:AMO Ab:OBA Jn:JON Mq:MIC Na:NAM Hab:HAB Sf:ZEP Ag:HAG Zc:ZEC',
  'Ml:MAL 1Mc:1MA 2Mc:2MA Mt:MAT Mc:MRK Lc:LUK Jo:JHN At:ACT Rm:ROM 1Cor:1CO 2Cor:2CO Gl:GAL Ef:EPH Fl:PHP Cl:COL',
  '1Ts:1TH 2Ts:2TH 1Tm:1TI 2Tm:2TI Tt:TIT Fm:PHM Hb:HEB Tg:JAS 1Pd:1PE 2Pd:2PE 1Jo:1JN 2Jo:2JN 3Jo:3JN Jd:JUD Ap:REV',
].join(' ').split(' ').map((pair) => pair.split(':')));

const sha = (value) => createHash('sha256').update(value).digest('hex');
const editionName = 'Figueiredo · edição de Lisboa (1791–1805)';
const credit = 'Trecho da edição de Lisboa de Figueiredo, transcrição Emendatio / Reverdin Fides, CC0 1.0. Grafia da edição.';
const chapterUrl = (book, chapter) => base + 'api/v1/bibles/' + id + '/' + book + '/' + chapter + '.json';
const londonDigest = '007b790050e499c5fa360fb97af1dfd1493229bb88c3d13f9bd838b11ea41b43';
const londonReference = 'https://archive.org/details/bibliasagradacon00figu/page/n';

export function isHistoricalProof(key, proof) {
  const [book, chapter] = key.split('.');
  const code = books.get(book);
  return Boolean(code && verseKey.test(key) && proof.edition === editionName &&
    proof.credit === credit && proof.reference === chapterUrl(code, chapter));
}

export function readHistoricalPassages(editionPath, manifest, epubDigest, londonOcrPath) {
  const bytes = readFileSync(editionPath);
  assert.equal(sha(bytes), digest, 'Arquivo histórico difere da versão conferida.');
  const edition = JSON.parse(bytes);
  assert.equal(edition.meta.id, id);
  assert.equal(edition.meta.version, '1.0.0');
  assert.equal(edition.meta.licence, 'CC0-1.0');
  assert.equal(edition.meta.versification, 'vulgate');
  assert.equal(manifest.editionSha256, digest);
  assert.equal(manifest.epubSha256, epubDigest);
  const passages = new Map();
  for (const row of manifest.passages) {
    const { verse, beforeSha256, historicalSha256, fragments = {}, reason, retain = false } = row;
    const [book, chapter, number] = verse.split('.');
    const code = books.get(book);
    const text = edition.text[code]?.[chapter]?.[number];
    assert.ok(code && verseKey.test(verse) && /^\d+$/.test(number) && text &&
      !suspiciousVerse(text) && /^[a-f0-9]{64}$/.test(beforeSha256) &&
      (!historicalSha256 || sha(text) === historicalSha256) && reason?.trim() && !passages.has(verse),
      'Equivalência histórica inválida: ' + verse);
    for (const [passage, selection] of Object.entries(fragments)) {
      assert.ok(verseKey.test(passage) && passage !== verse &&
        passage.replace(/[a-z]+$/, '') === verse && selection.before?.trim() &&
        selection.after?.trim() && text.includes(selection.after), 'Recorte histórico inválido: ' + passage);
    }
    passages.set(verse, { text, beforeSha256, fragments, reason, retain, proof: {
      edition: editionName, credit, reference: chapterUrl(code, chapter),
    } });
  }
  if (manifest.london1866?.length) {
    assert.ok(londonOcrPath, 'Arquivo OCR da edição de Londres obrigatório.');
    const ocr = readFileSync(londonOcrPath);
    assert.equal(sha(ocr), londonDigest, 'Arquivo OCR difere do fac-símile conferido.');
    const lines = ocr.toString('utf8').split(/\r?\n/);
    for (const row of manifest.london1866) {
      const { verse, firstLine, lastLine, printedPage, leaf, beforeSha256, historicalSha256, reason } = row;
      const [book, , number] = verse.split('.');
      const range = lines.slice(firstLine - 1, lastLine);
      const prefix = number + ' ';
      assert.ok(books.has(book) && verseKey.test(verse) && /^\d+$/.test(number) &&
        Number.isInteger(firstLine) && Number.isInteger(lastLine) && firstLine > 0 && lastLine >= firstLine &&
        Number.isInteger(printedPage) && printedPage > 0 && Number.isInteger(leaf) && leaf > 0 &&
        range.length && range[0].startsWith(prefix) && !lines[lastLine]?.trim() &&
        /^[a-f0-9]{64}$/.test(beforeSha256) && reason?.trim() && !passages.has(verse),
      'Linha ou página da edição de Londres inválida: ' + verse);
      const text = range.map((line) => line.trim()).join('\n')
        .replace(/(\p{L})-\n(?=\p{L})/gu, '$1').replace(/\s+/g, ' ')
        .slice(prefix.length).replace(/ +([:;,.!?])/g, '$1');
      assert.ok(text && sha(text) === historicalSha256 && !suspiciousVerse(text),
        'Versículo londrino difere da conferência: ' + verse);
      passages.set(verse, { text, beforeSha256, fragments: {}, proof: {
        edition: 'Figueiredo · edição de Londres (Harrison, 1866)',
        credit: 'Trecho da edição de Londres de Figueiredo (Harrison, 1866), domínio público. Grafia do fac-símile.',
        reference: londonReference + leaf,
      } });
    }
  }
  return passages;
}

export function historicalReading(entry, raw, { id, parts, reunited, text, witness }) {
  if (!entry || sha(raw) !== entry.beforeSha256) return null;
  if (entry.retain) return raw.includes(text) ? text : null;
  if (!parts || reunited) return text === raw || text === witness ? entry.text : null;
  const slice = entry.fragments[id];
  return slice?.before === text && raw.includes(text) ? slice.after : null;
}
