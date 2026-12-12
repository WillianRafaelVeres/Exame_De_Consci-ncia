// Importa um pacote de leituras para dentro do app. Tudo local, sem rede.
// Uso: node tools/liturgy/import-package.mjs pacote.json [--dry-run] [--out destino.json]
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { validateForBundle } from './validate.mjs';

const bundled = fileURLToPath(new URL('../../src/liturgy/data.json', import.meta.url));

export function importPackage(file, { out = bundled, dryRun = false } = {}) {
  const catalog = JSON.parse(readFileSync(file, 'utf8'));
  const summary = validateForBundle(catalog);
  if (!dryRun) {
    // Grava ao lado e troca de uma vez: o acervo atual nunca fica pela metade.
    writeFileSync(out + '.novo', JSON.stringify(catalog, null, 2) + '\n');
    renameSync(out + '.novo', out);
  }
  return summary;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const outIndex = args.indexOf('--out');
  const out = outIndex >= 0 ? args.splice(outIndex, 2)[1] : undefined;
  const dryRun = args.includes('--dry-run');
  const files = args.filter((arg) => !arg.startsWith('--'));
  if (files.length !== 1 || (outIndex >= 0 && (!out || out.startsWith('--'))) || args.length !== files.length + Number(dryRun)) {
    console.error('Uso: node tools/liturgy/import-package.mjs pacote.json [--dry-run] [--out destino.json]');
    process.exitCode = 2;
  } else {
    try {
      const result = importPackage(files[0], { out, dryRun });
      console.log((dryRun ? 'Conferido, nada gravado. ' : 'Importado. ')
        + (result.coverage ? result.coverage.from + ' a ' + result.coverage.to + ': ' : 'Sem cobertura: ')
        + result.days + ' dias, ' + result.forms + ' formulários, ' + result.readings + ' leituras, '
        + result.withText + ' com texto e ' + (result.readings - result.withText) + ' só com referência.');
    } catch (error) {
      console.error('Recusado: ' + error.message);
      process.exitCode = 1;
    }
  }
}
