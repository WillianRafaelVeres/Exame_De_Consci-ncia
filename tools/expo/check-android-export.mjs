import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import '../prayers/load-ts.mjs';

const directory = process.argv[2];
if (!directory) {
  console.error('Uso: node tools/expo/check-android-export.mjs DIRETÓRIO_DA_EXPORTAÇÃO');
  process.exit(1);
}

const root = fileURLToPath(new URL('../../', import.meta.url));
const output = resolve(directory);
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');

function exportFile(path) {
  const normalized = resolve(output, path.replaceAll('\\', '/'));
  const inside = relative(output, normalized);
  assert.ok(inside && !isAbsolute(inside) && !inside.split(/[\\/]/).includes('..'));
  return readFileSync(normalized);
}

function readAnimation(bytes, name) {
  assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', name);
  let frames = 0;
  let duration = 0;
  let loops;
  for (let pos = 12; pos + 8 <= bytes.length;) {
    const tag = bytes.toString('ascii', pos, pos + 4);
    const size = bytes.readUInt32LE(pos + 4);
    assert.ok(pos + 8 + size <= bytes.length, name);
    if (tag === 'ANIM') loops = bytes.readUInt16LE(pos + 12);
    if (tag === 'ANMF') {
      frames++;
      duration += bytes.readUIntLE(pos + 20, 3);
    }
    pos += 8 + size + (size % 2);
  }
  return { frames, duration, loops };
}

const metadata = JSON.parse(exportFile('metadata.json').toString('utf8'));
const android = metadata.fileMetadata?.android;
assert.ok(android && Array.isArray(android.assets), 'Metadados sem exportação Android');
const bundle = exportFile(android.bundle);
assert.ok(bundle.length > 0);
const manifest = new Set(android.assets.map(({ path, ext }) => ext + ':' + digest(exportFile(path))));

function checkAsset(path, type) {
  const bytes = readFileSync(resolve(root, path));
  assert.ok(manifest.has(type + ':' + digest(bytes)), 'Arquivo diferente ou ausente no bundle: ' + path);
  return bytes;
}

const require = createRequire(import.meta.url);
const { getAndroidResourceIdentifier } = require('@react-native/assets-registry/path-support');
const rosaryDir = 'assets/rosary/';
const rosaryFiles = readdirSync(resolve(root, rosaryDir));
const animations = rosaryFiles.filter((name) => name.endsWith('.webp')).sort();
const stills = rosaryFiles.filter((name) => name.endsWith('.png')).sort();
assert.equal(animations.length, 20);
assert.deepEqual(stills, animations.map((name) => name.replace(/\.webp$/, '-static.png')));
const drawableIds = [...animations, ...stills].map((file) => getAndroidResourceIdentifier({
  httpServerLocation: '/assets/assets/rosary',
  name: file.slice(0, file.lastIndexOf('.')),
}));
assert.equal(new Set(drawableIds).size, drawableIds.length, 'Colisão entre recursos Android do Rosário');

for (const name of animations) {
  const webp = checkAsset(rosaryDir + name, 'webp');
  const { frames, duration, loops } = readAnimation(webp, name);
  assert.ok(frames > 1, name);
  assert.equal(duration, 4000, name);
  assert.equal(loops, 1, name);
  const png = checkAsset(rosaryDir + name.replace(/\.webp$/, '-static.png'), 'png');
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', name);
}

globalThis.__DEV__ = false;
const { launchBlockers, prayerCategories } = await import('../../src/content/prayerLibrary.ts');
assert.deepEqual(launchBlockers(), [], 'Há oração pendente na distribuição');
const versions = prayerCategories.flatMap(({ prayers }) => prayers.flatMap(({ variants }) => variants));
assert.equal(versions.length, 61);
for (const { id, reading } of versions) {
  // O Hermes inclui os versículos do Ângelus como literais separados, unidos em execução.
  for (const line of reading.paragraphs.flatMap((paragraph) => paragraph.split('\n'))) {
    assert.ok(bundle.includes(Buffer.from(line)) || bundle.includes(Buffer.from(line, 'utf16le')),
      'Texto ausente do bundle Android: ' + id);
  }
}
checkAsset('assets/brand/brisa-monogram.png', 'png');
console.log('OK: todas as 61 versões de orações estão no JavaScript de distribuição Android.');

const startup = checkAsset('assets/brand/elias-horeb.webp', 'webp');
assert.ok(readAnimation(startup, 'Abertura de Elias').frames > 1);
checkAsset('assets/breviario/breviario.db', 'db');
const config = JSON.parse(readFileSync(resolve(root, 'app.json'), 'utf8'));
const [, fontPlugin] = config.expo.plugins.find((plugin) => Array.isArray(plugin) && plugin[0] === 'expo-font');
const fontAliases = fontPlugin.android.fonts.map(({ fontFamily, fontDefinitions }) => {
  assert.equal(fontDefinitions.length, 1);
  checkAsset(fontDefinitions[0].path, 'ttf');
  return fontFamily;
});
assert.deepEqual(fontAliases.sort(), ['Almendra', 'Lora', 'LoraSemiBold', 'PlusJakartaSans', 'PlusJakartaSansBold', 'PlusJakartaSansSemiBold']);
console.log('OK: seis fontes offline e os seis aliases nativos configurados para Android.');

console.log('OK: 20 WebP animados de 4 s com reprodução única e 20 PNG estáticos com hashes idênticos.');
console.log('OK: abertura de Elias, banco do Ofício e fontes presentes.');
console.log(JSON.stringify({ bundle: android.bundle, bytes: bundle.length, sha256: digest(bundle) }));
