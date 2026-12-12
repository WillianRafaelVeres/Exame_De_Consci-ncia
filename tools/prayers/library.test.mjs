import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import './load-ts.mjs';

globalThis.__DEV__ = true;

const { findPrayerCategory, launchBlockers, prayerCategories } = await import('../../src/content/prayerLibrary.ts');
const { isPublishable, screenApprovedIds, versionRecords } = await import('../../src/content/prayerRecords.ts');
const { localReadings } = await import('../../src/content/localReadings.ts');

const root = fileURLToPath(new URL('../../', import.meta.url));
const prayers = prayerCategories.flatMap((category) => category.prayers);
const versions = prayers.flatMap((prayer) => prayer.variants);
const readable = versions.filter((version) => version.reading);
const published = readable.filter((version) => screenApprovedIds.includes(version.id));
const readableIds = readable.map(({ id }) => id).sort();
// Formas em uso no Missal brasileiro: ficam sem texto.
const withheld = ['confesso', 'credo_apostolico', 'pai_nosso', 'tantum_ergo_portugues'];

// Impressão digital dos textos aprovados em tela, tirada do commit f608571. Mudar um deles exige
// nova aprovação e a atualização consciente deste quadro.
const approvedOnScreen = {
  sinal_da_cruz_terco: ['Oferecimento do Terço', 'bcb494ae026d91c9'],
  oferecimento_terco: ['Oferecimento do Terço', 'c16c563a5852cd08'],
  oracao_inicial_exame_diario: ['Exame diário', 'bff2d65031f88b40'],
  ato_contricao_exame_diario: ['Exame diário', 'c0eb6b23259e7f05'],
  salve_rainha: ['Encerramento do Terço', '536319fda6eda0ac'],
  angelus_versiculos_terco: ['Orações iniciais do Terço', '9e673ea292ac2f53'],
  infinitas_gracas: ['Encerramento do Terço', '074046d7b5074177'],
};

test('são 47 fichas e 61 versões, cada uma com o seu registro', () => {
  assert.equal(prayers.length, 47);
  assert.equal(versions.length, 61);
  assert.equal(new Set(prayers.map(({ id }) => id)).size, 47);
  assert.equal(new Set(versions.map(({ id }) => id)).size, 61);
  assert.deepEqual(Object.keys(versionRecords).sort(), versions.map(({ id }) => id).sort());
});

test('a língua de cada versão está declarada', () => {
  for (const { id, record } of versions) {
    assert.equal(record.language, id.startsWith('latin_') ? 'la' : 'pt-BR', id);
  }
});

test('as sete versões aprovadas em tela continuam legíveis, sem mudar o texto', () => {
  assert.deepEqual(published.map(({ id }) => id).sort(), Object.keys(approvedOnScreen).sort());
  assert.deepEqual([...screenApprovedIds].sort(), Object.keys(approvedOnScreen).sort());
  for (const version of published) {
    const [edition, digest] = approvedOnScreen[version.id];
    assert.equal(version.reading.edition, edition, version.id);
    const found = createHash('sha256').update(JSON.stringify(version.reading)).digest('hex').slice(0, 16);
    assert.equal(found, digest, version.id);
  }
});

test('os textos que já estavam no projeto são lidos, menos os do Missal', () => {
  assert.deepEqual(readableIds, versions.map(({ id }) => id).filter((id) => !withheld.includes(id)).sort());
  assert.deepEqual(Object.keys(localReadings).sort(), readableIds.filter((id) => !screenApprovedIds.includes(id)));
});

test('aprovação em tela não vale como prova de fonte nem de permissão', () => {
  for (const { id, record } of published) assert.equal(record.approval.by, 'Rafael', id);
  for (const { id, record } of readable) {
    assert.equal(record.permission.status, 'pendente', id);
    assert.notEqual(record.source.status, 'conferida', id);
    assert.ok(record.pendencies.length > 0, id);
  }
  const blockers = launchBlockers();
  assert.deepEqual(blockers.map(({ id }) => id).sort(), readableIds);
  for (const blocker of blockers) {
    assert.ok(blocker.reasons.includes('permissão não comprovada'), blocker.id);
    assert.ok(blocker.reasons.includes('fonte e edição não conferidas'), blocker.id);
  }
});

const ready = {
  language: 'pt-BR',
  approval: { by: 'Rafael', screen: 'Revisão' },
  source: { status: 'conferida', edition: 'Edição de teste', checkedOn: '2026-12-12' },
  permission: { status: 'dominio_publico', evidence: 'Evidência de teste', checkedOn: '2026-12-12' },
  pendencies: [],
};

test('versão nova só é publicada com texto, aprovação, fonte conferida e permissão com evidência', () => {
  const words = ['Texto de teste.'];
  assert.equal(isPublishable('nova', ready, words), true);
  const cases = [
    { approval: null },
    { approval: { by: ' ', screen: 'Revisão' } },
    { approval: { by: 'Rafael', screen: '' } },
    { source: { status: 'candidata', candidates: ['Edição antiga'] } },
    { source: { status: 'nao_pesquisada' } },
    { source: { status: 'conferida', edition: ' ', checkedOn: '2026-12-12' } },
    { permission: { status: 'pendente' } },
    { permission: { status: 'autorizada', evidence: '', checkedOn: '2026-12-12' } },
  ];
  for (const change of cases) assert.equal(isPublishable('nova', { ...ready, ...change }, words), false, JSON.stringify(change));
  for (const empty of [[], ['  '], ['Texto de teste.', '']]) assert.equal(isPublishable('nova', ready, empty), false);
});

test('a exceção das telas aprovadas não se estende a outra versão', () => {
  const unproven = versionRecords.salve_rainha;
  const words = ['Texto de teste.'];
  assert.equal(isPublishable('salve_rainha', unproven, words), true);
  assert.equal(isPublishable('pai_nosso', unproven, words), false);
  assert.equal(isPublishable('salve_rainha', { ...unproven, approval: null }, words), false);
});

test('os rótulos de seleção distinguem o idioma sem expor fontes candidatas', () => {
  const salve = versions.find((version) => version.id === 'salve_rainha');
  const paterNoster = versions.find((version) => version.id === 'latin_pater_noster');
  assert.equal(salve.label, 'Português');
  assert.equal(paterNoster.label, 'Latim · Pater noster');
  assert.equal(versions.find((version) => version.id === 'pai_nosso').reading, undefined);
});

test('o Terço e o Exame mostram os textos aprovados: eles contam mesmo fora da Biblioteca', () => {
  const hidden = prayerCategories.map((category) => ({
    ...category,
    prayers: category.prayers.map((prayer) => ({
      ...prayer,
      variants: prayer.variants.map(({ reading, ...variant }) => variant),
    })),
  }));
  assert.deepEqual(launchBlockers(hidden).map(({ id }) => id).sort(), Object.keys(approvedOnScreen).sort());
});

test('a navegação acha as categorias por identificador, título e nomes antigos', () => {
  for (const category of prayerCategories) {
    assert.ok(category.prayers.length > 0);
    assert.equal(findPrayerCategory(category.id), category);
    assert.equal(findPrayerCategory(category.title), category);
  }
  assert.equal(findPrayerCategory('Orações Tradicionais')?.id, 'essenciais');
  assert.equal(findPrayerCategory('  Ato de Contrição ')?.id, 'exame-e-confissao');
  assert.equal(findPrayerCategory('Virtudes Teologais')?.id, 'fe-e-vida-espiritual');
  for (const value of ['nao-existe', '', undefined, ['essenciais']]) assert.equal(findPrayerCategory(value), undefined);
});

// Segue os imports do próprio app (relativos e pelo apelido @/) a partir das telas.
function resolveImport(file, specifier) {
  const base = specifier.startsWith('@/') ? join(root, 'src', specifier.slice(2)) : resolve(dirname(file), specifier);
  return [base, base + '.ts', base + '.tsx', join(base, 'index.ts'), join(base, 'index.tsx')]
    .find((candidate) => /\.[a-z0-9]+$/i.test(candidate) && existsSync(candidate));
}
function reachable(entries) {
  const seen = new Set();
  const queue = [...entries];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!/\.tsx?$/.test(file)) continue;
    const code = readFileSync(file, 'utf8');
    for (const [, specifier] of code.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\brequire\(\s*|^import\s+)['"]((?:\.|@\/)[^'"]*)['"]/gm)) {
      const found = resolveImport(file, specifier);
      assert.ok(found, 'import não resolvido em ' + relative(root, file) + ': ' + specifier);
      queue.push(found);
    }
  }
  return [...seen].map((file) => relative(root, file).replaceAll('\\', '/'));
}
const screens = (folder) => readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
  entry.isDirectory() ? screens(join(folder, entry.name)) : /\.tsx?$/.test(entry.name) ? [join(folder, entry.name)] : []);

test('o rastreio entende o apelido @/', () => {
  const from = join(root, 'app/(tabs)/prayers.tsx');
  assert.equal(resolveImport(from, '@/content/prayers'), join(root, 'src/content/prayers.ts'));
});

test('o acervo antigo, sem fonte aprovada, não chega a nenhuma tela', () => {
  const files = reachable(screens(join(root, 'app')));
  assert.ok(files.includes('src/content/prayerLibrary.ts'), 'o rastreio de imports precisa achar a Biblioteca');
  assert.ok(files.includes('src/content/examPrayers.ts'));
  assert.ok(!files.includes('src/content/prayers.ts'));
  assert.ok(!files.includes('src/db/queries/prayers.ts'));
});

test('as telas da Biblioteca leem tudo do próprio app, sem rede', () => {
  const files = reachable([join(root, 'app/(tabs)/prayers.tsx'), join(root, 'app/prayers/[category].tsx')]);
  for (const needed of ['src/content/prayerRecords.ts', 'src/content/rosaryPrayers.ts', 'src/components/ReadingText.tsx',
    'src/services/brisaPreferences.ts']) assert.ok(files.includes(needed), needed);
  for (const file of files.filter((name) => /\.tsx?$/.test(name))) {
    assert.doesNotMatch(readFileSync(join(root, file), 'utf8'), /\bfetch\s*\(|XMLHttpRequest|WebSocket|https?:\/\//, file);
  }
});

test('conferência de lançamento: aponta as pendências e só falha com --release', () => {
  const run = (...args) => spawnSync(process.execPath, [
    '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', join(root, 'tools/prayers/check-library.mjs'), ...args,
  ], { encoding: 'utf8' });
  const normal = run();
  assert.equal(normal.status, 0, normal.stderr);
  assert.match(normal.stdout, /47 fichas, 61 versões: 57 legíveis, 4 em revisão/);
  assert.match(normal.stdout, /57 textos exibidos pelo app ainda impedem o lançamento/);
  assert.equal(run('--release').status, 1);
  assert.equal(run('--outra').status, 2);
});

test('fonte candidata exige pelo menos uma edição com ano certo', () => {
  for (const [id, { source }] of Object.entries(versionRecords)) {
    if (source.status !== 'candidata') continue;
    assert.ok(source.candidates.some((name) => /\b1[89]\d\d\b/.test(name) && !/incerto/.test(name)), id);
  }
});

test('a Biblioteca distribuída deixa de fora as versões com pendência de fonte ou permissão', () => {
  const modules = new URL('./load-ts.mjs', import.meta.url).href;
  const library = new URL('../../src/content/prayerLibrary.ts', import.meta.url).href;
  const js = 'globalThis.__DEV__=false; const {prayerCategories}=await import(' + JSON.stringify(library) +
    '); if (prayerCategories.some(({prayers})=>prayers.some(({variants})=>variants.some(({reading})=>reading)))) process.exit(1);';
  const result = spawnSync(process.execPath, ['--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', '--import', modules,
    '--input-type=module', '-e', js], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
});
