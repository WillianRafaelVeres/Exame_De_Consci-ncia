import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { verseKey } from '../../src/liturgy/catalog.ts';

export function indexGraphicAnnotations(document, epubSha256) {
  const entries = new Map();
  if (!document) return entries;
  assert.equal(document.epub_sha256, epubSha256, 'Anotações gráficas de outro EPUB.');
  for (const { chave, sha256, motivos } of document.itens) {
    assert.ok(verseKey.test(chave) && !/[a-z]$/.test(chave) && !entries.has(chave) &&
      /^[a-f0-9]{64}$/.test(sha256) && Array.isArray(motivos) && motivos.length > 0 &&
      motivos.every(({ motivo, trecho }) => motivo?.trim() && trecho?.trim()), 'Anotação gráfica inválida.');
    entries.set(chave, { sha256, motivos });
  }
  return entries;
}

export function keepsGraphicMarks(entry, raw, reports) {
  return Boolean(entry && reports?.length && reports.every((report) =>
    report.classe === 'leve' && !report.bloqueia && !report.fromPrint &&
    entry.motivos.some(({ motivo, trecho }) => report.motivo === motivo && report.trecho === trecho)
  ) && createHash('sha256').update(raw).digest('hex') === entry.sha256);
}
