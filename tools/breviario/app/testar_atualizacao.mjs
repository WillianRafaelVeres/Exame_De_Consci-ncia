// Etapa 11 — confere que "banco empacotado + pacote de atualização" == "banco novo", hora a hora.
//
// Lê as 61.360 horas e os 7.670 dias de dois jeitos e compara:
//   A) assets/breviario/breviario.db  +  src/breviario/contentPatch.json   (o que o app vai mostrar)
//   B) o banco novo gerado por aplicar.py (build/breviario/breviario-app.db), sem pacote
// Também confere que um pacote de OUTRO banco é ignorado.
//
// Uso: node tools/breviario/app/testar_atualizacao.mjs [caminho do banco novo] [--amostra N]
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { BreviarioRepository } = await import(pathToFileURL(path.join(ROOT, 'src/breviario/repository.ts')).href);
const args = process.argv.slice(2);
const newPath = args[0] && !args[0].startsWith('--') ? args[0] : path.join(ROOT, 'build/breviario/breviario-app.db');
const ai = args.indexOf('--amostra');
const AMOSTRA = ai >= 0 ? Number(args[ai + 1]) : 0;

const basePath = path.join(ROOT, 'assets/breviario/breviario.db');
const baseSha = createHash('sha256').update(readFileSync(basePath)).digest('hex');
const patch = JSON.parse(readFileSync(path.join(ROOT, 'src/breviario/contentPatch.json'), 'utf8'));

const plain = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
function adapter(file) {
  const db = new DatabaseSync(file, { readOnly: true });
  return {
    async getFirst(sql, p) { return plain(db.prepare(sql).get(...p) ?? null); },
    async getAll(sql, p) { return plain(db.prepare(sql).all(...p)); },
  };
}
const A = new BreviarioRepository(adapter(basePath), { patch, baseSha256: baseSha });
const B = new BreviarioRepository(adapter(newPath));
const wrong = new BreviarioRepository(adapter(basePath), { patch, baseSha256: 'outro-banco' });

assert.equal(A.patchVersion, patch.base === baseSha ? patch.version : 0, 'pacote não aplicado');
assert.equal(wrong.patchVersion, 0, 'pacote de outro banco deveria ser ignorado');

// compara só o que o app mostra (ids de bloco iguais; ids de linha podem diferir)
const view = (o) => o && { header: o.header, blocks: o.blocks.map((b) => ({ id: b.id, la: b.la, pt: b.pt, st: b.ptStatus })) };
const days = (await B.getDays('2025-01-01', '2045-12-31')).map((d) => d.date);
let jobs = days.flatMap((d) => [0, 1, 2, 3, 4, 5, 6, 7].map((h) => [d, h]));
if (AMOSTRA) jobs = jobs.filter((_, i) => i % Math.ceil(jobs.length / AMOSTRA) === 0);
let diff = 0, approved = 0, changedVsBase = 0;
const plainBase = new BreviarioRepository(adapter(basePath));
for (const [d, h] of jobs) {
  const a = view(plain(await A.getOffice(d, h)));
  const b = view(plain(await B.getOffice(d, h)));
  try { assert.deepEqual(a, b); } catch { if (diff++ < 5) console.error('diferença', d, h); }
  for (const blk of a.blocks) approved += blk.st.filter((s) => s === 'a').length;
  if (JSON.stringify(view(plain(await plainBase.getOffice(d, h)))) !== JSON.stringify(a)) changedVsBase++;
}
const dA = plain(await A.getDays('2025-01-01', '2045-12-31'));
const dB = plain(await B.getDays('2025-01-01', '2045-12-31'));
let dayDiff = 0;
dA.forEach((x, i) => { try { assert.deepEqual(x, dB[i]); } catch { dayDiff++; } });
const info = await A.getInfo();
console.log(JSON.stringify({
  pacote: { versao: patch.version, base_confere: patch.base === baseSha, blocos: Object.keys(patch.blocks).length,
    linhas_novas: patch.lines.length, nomes: Object.keys(patch.names).length, KB: +(JSON.stringify(patch).length / 1024).toFixed(1) },
  horas_conferidas: jobs.length, horas_diferentes: diff, horas_mudadas_pelo_pacote: changedVsBase,
  linhas_aprovadas_vistas: approved, dias_diferentes: dayDiff,
  info: { revisoes: info.ptReviews, versao_conteudo: info.contentVersion },
}, null, 1));
process.exit(diff || dayDiff ? 1 : 0);
