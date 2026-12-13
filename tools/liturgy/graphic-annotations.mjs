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

const facets = new Set(['grafia_literal', 'fiel_ao_impresso', 'correcao_grafica_confirmada']);
const sha = (text) => createHash('sha256').update(text).digest('hex');
const letters = (text) => text.normalize('NFD').replace(/[\p{M}\p{P}\p{Z}\s]/gu, '');
const canonical = (id) => id.replace(/^Jó\./, 'Job.');

function verifiedPage(page) {
  return /^[1-9]\d{0,3}$/.test(page?.pagina) && Number.isInteger(page.volume) &&
    /^https:\/\/archive\.org\/details\/[^/]+\/page\/n\d+$/.test(page.referencia ?? '') &&
    page.referencia.endsWith('/page/n' + (Number(page.pagina) - 1));
}

export function indexDetailedGraphics(documents, epubSha256, editorialSignals, fidelity) {
  const signals = Map.groupBy(editorialSignals, ({ id }) => canonical(id));
  const entries = new Map();
  for (const document of documents) {
    assert.equal(document.epub_sha256, epubSha256, 'Revisão gráfica de outro EPUB.');
    for (const row of document.itens) {
      const { chave, categoria, grafia_literal: raw, sha256, justificativa, motivos, fac_simile: page } = row;
      assert.ok(verseKey.test(chave) && !/[a-z]$/.test(chave) && !entries.has(chave) &&
        facets.has(categoria) && raw?.trim() && sha(raw) === sha256 && justificativa?.trim() &&
        Array.isArray(motivos), 'Revisão gráfica inválida: ' + chave);
      const current = signals.get(chave) ?? [];
      const known = row.sinais_reconhecidos ?? [];
      const confirmed = current.length === known.length && current.every((signal) =>
        known.some(({ id, tipos, texto }) => canonical(id) === chave && texto === signal.texto &&
          texto === raw && JSON.stringify(tipos) === JSON.stringify(signal.tipos)));
      if (!confirmed) continue;
      const printed = categoria === 'fiel_ao_impresso';
      const corrected = categoria === 'correcao_grafica_confirmada';
      if ((printed || corrected) && !verifiedPage(page)) continue;
      if (printed) {
        const print = fidelity.get(chave);
        if (print?.antes !== raw || print?.volume !== page.volume || print?.pagina !== page.pagina) continue;
      }
      if (corrected && (row.antes !== raw || !row.depois?.trim() ||
          sha(row.depois) !== row.sha256_depois || letters(row.depois) !== letters(raw))) continue;
      entries.set(chave, { raw, text: corrected ? row.depois : raw, motivos, printed, corrected,
        proof: page ? { edition: 'Figueiredo · Editôra das Américas, 1950',
          credit: 'Grafia ou pontuação cotejada com o fac-símile da edição Figueiredo de 1950, via Internet Archive.',
          reference: page.referencia } : undefined });
    }
  }
  return entries;
}

export function detailedGraphicReading(entry, raw, reports, found) {
  if (!entry || entry.raw !== raw || found ||
      reports?.some((report) => report.classe !== 'leve' || report.bloqueia || report.fromPrint ||
        !entry.motivos.some(({ motivo, trecho }) => report.motivo === motivo && report.trecho === trecho))) return null;
  return entry;
}
