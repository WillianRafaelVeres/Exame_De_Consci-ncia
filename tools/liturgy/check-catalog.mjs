import { readFileSync } from 'node:fs';
import { validateCatalog } from './validate.mjs';

const [path, from, to] = process.argv.slice(2);
if (process.argv.length > 5 || (Boolean(from) !== Boolean(to))) {
  console.error('Uso: node tools/liturgy/check-catalog.mjs [arquivo.json [AAAA-MM-DD AAAA-MM-DD]]');
  process.exitCode = 1;
} else {
  try {
    const file = path ?? new URL('../../src/liturgy/data.json', import.meta.url);
    const catalog = JSON.parse(readFileSync(file, 'utf8'));
    const result = validateCatalog(catalog, from && to ? { from, to } : null);
    if (result.coverage) {
      console.log(result.coverage.from + ' a ' + result.coverage.to);
      console.log(result.days + ' dias, ' + result.forms + ' formulários, ' + result.readings + ' leituras: '
        + result.withText + ' com texto exibível e ' + (result.readings - result.withText) + ' só com referência.');
    } else {
      console.log('Acervo sem cobertura. Nenhuma leitura disponível.');
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
