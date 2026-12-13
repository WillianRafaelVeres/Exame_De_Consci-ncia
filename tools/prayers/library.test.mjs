import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import './load-ts.mjs';

globalThis.__DEV__ = true;

const { findPrayerCategory, launchBlockers, prayerCategories } = await import('../../src/content/prayerLibrary.ts');
const { isPublishable, hasProvenSource, hasProvenPermission, screenApprovedIds, versionRecords } = await import('../../src/content/prayerRecords.ts');
const { openingPrayer, contritionPrayer } = await import('../../src/content/examPrayers.ts');
const { rosaryOffering, rosaryAngelus, signOfTheCross, salveRainhaParagraphs, rosaryThanksgiving } = await import('../../src/content/rosaryPrayers.ts');

const root = fileURLToPath(new URL('../../', import.meta.url));
const prayers = prayerCategories.flatMap((category) => category.prayers);
const versions = prayers.flatMap((prayer) => prayer.variants);
const sharedTexts = {
  sinal_da_cruz_terco: [signOfTheCross],
  oferecimento_terco: rosaryOffering,
  oracao_inicial_exame_diario: openingPrayer.split('\n\n'),
  ato_contricao_exame_diario: contritionPrayer.split('\n\n'),
  salve_rainha: salveRainhaParagraphs,
  angelus_versiculos_terco: rosaryAngelus.map((pair) => pair.join('\n')),
  infinitas_gracas: [rosaryThanksgiving],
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

test('as orações das telas e da Biblioteca compartilham o texto e o registro de origem', () => {
  assert.deepEqual([...screenApprovedIds].sort(), Object.keys(sharedTexts).sort());
  for (const [id, paragraphs] of Object.entries(sharedTexts)) {
    const version = versions.find((item) => item.id === id);
    assert.deepEqual(version.reading.paragraphs, paragraphs, id);
    assert.equal(version.record.approval.by, 'Rafael', id);
    if (id !== 'sinal_da_cruz_terco') assert.match(version.record.permission.evidence, /Rafael/);
  }
  assert.equal(signOfTheCross, 'Em nome do Pai, do Filho e do Espírito Santo. Amém.');
  assert.match(rosaryThanksgiving, /para mais Vos obrigar/i);
  assert.equal(rosaryAngelus.length, 3);
  assert.ok(rosaryAngelus.every((pair) => pair.length === 2));
});

test('todas as versões distribuídas têm orações e procedência verificável', () => {
  for (const { id, record, reading } of versions) {
    assert.ok(reading.paragraphs.join(' ').length >= 30, id);
    assert.ok(hasProvenSource(record), id);
    assert.ok(hasProvenPermission(record), id);
    assert.equal(record.pendencies.length, 0, id);
  }
  assert.deepEqual(launchBlockers(), []);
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
  assert.equal(isPublishable(ready, words), true);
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
  for (const change of cases) assert.equal(isPublishable({ ...ready, ...change }, words), false, JSON.stringify(change));
  for (const empty of [[], ['  '], ['Texto de teste.', '']]) assert.equal(isPublishable(ready, empty), false);
});

test('aprovar em tela nunca substitui prova de fonte e permissão', () => {
  const unproven = versionRecords.salve_rainha;
  assert.ok(unproven.approval);
  assert.equal(isPublishable(unproven, ['Texto de teste.']), false);
  const broken = [{ prayers: [{ title: 'Teste', variants: [{ id: 'teste', label: 'Português', record: unproven }] }] }];
  assert.deepEqual(launchBlockers(broken)[0].reasons, [
    'fonte e edição não conferidas', 'permissão não comprovada', 'texto indisponível para distribuição',
  ]);
});

test('os rótulos do seletor distinguem língua e variante', () => {
  assert.equal(versions.find(({ id }) => id === 'salve_rainha').label, 'Português');
  assert.equal(versions.find(({ id }) => id === 'latin_pater_noster').label, 'Latim · Pater noster');
  assert.equal(versions.find(({ id }) => id === 'angelus').reading.paragraphs.filter(
    (paragraph) => paragraph === versions.find(({ id }) => id === 'ave_maria').reading.paragraphs.join(' '),
  ).length, 3);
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
    assert.doesNotMatch(readFileSync(join(root, file), 'utf8'), /\bfetch\s*\(|XMLHttpRequest|WebSocket/, file);
  }
});

test('a distribuição comprova o catálogo offline completo em um processo sem modo dev', () => {
  const run = (...args) => spawnSync(process.execPath, [
    '--disable-warning=MODULE_TYPELESS_PACKAGE_JSON', join(root, 'tools/prayers/check-library.mjs'), ...args,
  ], { encoding: 'utf8' });
  const dev = run();
  const release = run('--release');
  assert.equal(dev.status, 0, dev.stderr);
  assert.equal(release.status, 0, release.stderr);
  assert.equal(release.stdout, dev.stdout);
  assert.match(release.stdout, /47 fichas, 61 versões: 61 legíveis, 0 em revisão/);
  assert.match(release.stdout, /0 versões do catálogo aprovado ainda aguardam liberação/);
  assert.equal(run('--outra').status, 2);
});

test('fonte candidata exige pelo menos uma edição com ano certo', () => {
  for (const [id, { source }] of Object.entries(versionRecords)) {
    if (source.status !== 'candidata') continue;
    assert.ok(source.candidates.some((name) => /\b1[89]\d\d\b/.test(name) && !/incerto/.test(name)), id);
  }
});
