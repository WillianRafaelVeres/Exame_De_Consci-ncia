// Resume a Biblioteca e lista o que impede o lançamento.
// Uso: node tools/prayers/check-library.mjs [--release]
import './load-ts.mjs';

const args = process.argv.slice(2);
if (args.some((arg) => arg !== '--release')) {
  console.error('Uso: node tools/prayers/check-library.mjs [--release]');
  process.exit(2);
}

globalThis.__DEV__ = true; // Inspeciona também o acervo que fica fora da distribuição.
const { launchBlockers, prayerCategories } = await import('../../src/content/prayerLibrary.ts');
const prayers = prayerCategories.flatMap((category) => category.prayers);
const versions = prayers.flatMap((prayer) => prayer.variants);
const readable = versions.filter((version) => version.reading).length;
const blockers = launchBlockers();

console.log(prayers.length + ' fichas, ' + versions.length + ' versões: '
  + readable + ' legíveis, ' + (versions.length - readable) + ' em revisão.');
console.log(blockers.length + ' textos exibidos pelo app ainda impedem o lançamento.');
for (const blocker of blockers) {
  console.log('- ' + blocker.title + ': ' + blocker.reasons.join('; ') + '. Pendências: ' + blocker.pendencies.join('; ') + '.');
}
if (args.includes('--release') && blockers.length) process.exitCode = 1;
