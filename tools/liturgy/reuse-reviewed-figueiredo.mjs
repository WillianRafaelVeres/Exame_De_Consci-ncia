import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseReference, sourceCanBeShown } from '../../src/liturgy/catalog.ts';
import { writeCatalog } from './adapt-antigravity-2027.mjs';
import { readFigueiredoChapters, sourceBookCodes } from './figueiredo-epub.mjs';
import { validateForBundle } from './validate.mjs';

const sourceId = 'figueiredo-scriptura-1950';

function referenceKey(reading) {
  const reference = parseReference(reading.reference);
  if (!reference || reading.referenceStatus || reference.ranges.some(({ start, end }) => start.parts || end.parts)) return null;
  return JSON.stringify([reading.kind, reference, reading.psalm]);
}

export function reuseReviewedFigueiredo(catalog, from, to, epubPath) {
  validateForBundle(catalog);
  assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) &&
    from >= catalog.coverage.from && to <= catalog.coverage.to && from <= to, 'Intervalo inválido.');
  const source = catalog.sources.find(({ id }) => id === sourceId);
  assert.ok(source && sourceCanBeShown(source), 'Edição Figueiredo conferida indisponível.');
  const byReference = new Map();
  for (const { date, forms } of catalog.days) {
    for (const form of forms) {
      for (const reading of form.readings) {
        if (reading.sourceId !== sourceId || reading.numbering || reading.cuts?.length) continue;
        const key = referenceKey(reading);
        if (!key) continue;
        const previous = byReference.get(key);
        if (previous === false) continue;
        if (previous && JSON.stringify(previous.paragraphs) !== JSON.stringify(reading.paragraphs)) {
          byReference.set(key, false);
        } else if (!previous) {
          byReference.set(key, { date, paragraphs: reading.paragraphs });
        }
      }
    }
  }

  const candidates = [];
  const chapterKeys = new Set();
  for (const { date, forms } of catalog.days) {
    if (date < from || date > to) continue;
    for (const form of forms) {
      for (const reading of form.readings) {
        if (reading.sourceId || reading.paragraphs) continue;
        const previous = byReference.get(referenceKey(reading));
        if (!previous) continue;
        const book = parseReference(reading.reference).book;
        const code = sourceBookCodes.get(book);
        if (!code) continue;
        const verses = previous.paragraphs.flat().map((id) => {
          const match = /^([^.]+)\.([1-9]\d{0,2})\.([1-9]\d{0,2})$/.exec(id);
          return match && match[1] === (source.books?.[book] ?? book) ? { id, chapter: code + '.' + match[2], verse: match[3] } : null;
        });
        if (!verses.every(Boolean)) continue;
        for (const { chapter } of verses) chapterKeys.add(chapter);
        candidates.push({ date, reading, previous, verses });
      }
    }
  }

  const { chapters, sha256 } = readFigueiredoChapters(epubPath, chapterKeys);
  const reused = [];
  const withheld = [];
  for (const { date, reading, previous, verses } of candidates) {
    const record = { date, reference: reading.reference, verifiedIn: previous.date };
    if (verses.some(({ id, chapter, verse }) => source.verses[id] !== chapters[chapter]?.[verse])) {
      withheld.push(record);
      continue;
    }
    Object.assign(reading, { sourceId, paragraphs: previous.paragraphs });
    reused.push(record);
  }
  return { ...validateForBundle(catalog), from, to, sha256, reused, withheld };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [from, to, epubPath, ...options] = process.argv.slice(2);
  assert.ok(from && to && epubPath && (options.length === 0 || String(options) === '--write'),
    'Uso: node tools/liturgy/reuse-reviewed-figueiredo.mjs DE A FARINHA_EPUB [--write]');
  const path = new URL('../../src/liturgy/data.json', import.meta.url);
  const catalog = JSON.parse(readFileSync(path, 'utf8'));
  const audit = reuseReviewedFigueiredo(catalog, from, to, epubPath);
  if (options.includes('--write')) {
    const { days, ...envelope } = catalog;
    writeCatalog(path, envelope, days.map((day) => '    ' + JSON.stringify(day)), 'days', ['[', ']']);
  }
  console.log(JSON.stringify(audit, null, 2));
}
