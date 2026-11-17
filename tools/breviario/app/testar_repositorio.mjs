// Etapa 8 — testa src/breviario/repository.ts contra o banco real (assets/breviario/breviario.db).
//
// Roda as MESMAS consultas que o app (o repositório recebe um adaptador; aqui, node:sqlite) e compara
// o resultado, hora a hora, com uma leitura independente do banco feita aqui mesmo. Também confere
// o calendário, os casos de borda e mede o tempo das consultas.
//
// Uso: node tools/breviario/app/testar_repositorio.mjs [--amostra N]   (sem --amostra: todas as horas)
// Requer Node 22.6+ (node:sqlite e remoção de tipos do TypeScript).
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DB = path.join(ROOT, 'assets', 'breviario', 'breviario.db');
const repoModule = await import(pathToFileURL(path.join(ROOT, 'src', 'breviario', 'repository.ts')).href);
const { BreviarioRepository, displayPtLine, statusSummary, isPairable, plainText } = repoModule;

const amostraArg = process.argv.indexOf('--amostra');
const AMOSTRA = amostraArg > 0 ? Number(process.argv[amostraArg + 1]) : 0;

const db = new DatabaseSync(DB, { readOnly: true });
const plain = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
let queries = 0;
const adapter = {
  async getFirst(sql, params) { queries++; return plain(db.prepare(sql).get(...params) ?? null); },
  async getAll(sql, params) { queries++; return plain(db.prepare(sql).all(...params)); },
};
const repo = new BreviarioRepository(adapter);

// leitura independente (sem cache, uma consulta por coisa)
const qLine = db.prepare('SELECT kind, runs FROM line WHERE id = ?');
const qBlock = db.prepare('SELECT la, pt, pt_status FROM block WHERE id = ?');
const qOffice = db.prepare(
  'SELECT h.blocks, hd.data FROM office o JOIN hour h ON h.id = o.hour_id JOIN header hd ON hd.id = o.header_id WHERE o.date = ? AND o.hour = ?');
const lineCache = new Map();
function rawLine(id) {
  if (!lineCache.has(id)) { const r = qLine.get(id); lineCache.set(id, { kind: r.kind, runs: JSON.parse(r.runs) }); }
  return lineCache.get(id);
}
function rawOffice(date, hour) {
  const o = qOffice.get(date, hour);
  if (!o) return null;
  const header = JSON.parse(o.data);
  const blocks = o.blocks.split(',').map(Number).map((id) => {
    const b = qBlock.get(id);
    const ids = (s) => (s ? s.split(',').map(Number) : []);
    return { id, la: ids(b.la).map(rawLine), pt: ids(b.pt).map(rawLine), ptStatus: [...b.pt_status] };
  });
  return { date, hour, header: { title: header.title ?? [], commemorations: header.commemorations ?? [] }, blocks };
}

const results = { horas: 0, dias: 0, statusPorPalavra: { t: 0, r: 0, a: 0, l: 0, m: 0, e: 0, n: 0 }, falhas: [] };
const info = await repo.getInfo();
assert.equal(info.schemaVersion, 2);
assert.equal(info.rangeStart, '2025-01-01');
assert.equal(info.rangeEnd, '2045-12-31');

// ---- todas as horas (ou uma amostra)
const dates = db.prepare('SELECT date FROM day ORDER BY date').all().map((r) => r.date);
let jobs = dates.flatMap((d) => [0, 1, 2, 3, 4, 5, 6, 7].map((h) => [d, h]));
if (AMOSTRA) {
  let seed = 2026;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  jobs = jobs.filter(() => rnd() < AMOSTRA / jobs.length);
}
const t0 = performance.now();
let cold = [];
for (const [date, hour] of jobs) {
  const s = performance.now();
  const got = await repo.getOffice(date, hour);
  if (cold.length < 200) cold.push(performance.now() - s);
  const want = rawOffice(date, hour);
  try {
    assert.ok(got, 'getOffice devolveu null');
    assert.deepEqual(plain(got), plain(want));
    for (const b of got.blocks) {
      assert.equal(b.pt.length, b.ptStatus.length);
      b.pt.forEach((_, i) => {
        const d = displayPtLine(b, i);
        if (d.status === 'e') assert.ok(d.fromLatin && (!isPairable(b) || d.line === b.la[i]));
        if (d.fromLatin && d.status !== 'e') assert.equal(d.line, b.pt[i]);
      });
    }
    const s2 = statusSummary(got);
    for (const k of Object.keys(s2)) results.statusPorPalavra[k] += s2[k];
  } catch (e) {
    if (results.falhas.length < 20) results.falhas.push(`${date} ${hour}: ${e.message.split('\n')[0]}`);
  }
  results.horas++;
}
const ms = performance.now() - t0;

// ---- calendário
const days = await repo.getDays(info.rangeStart, info.rangeEnd);
assert.equal(days.length, dates.length);
for (const d of days) {
  assert.ok(d.titleLa && d.rankLa && d.color && d.season, `dia incompleto ${d.date}`);
  assert.ok([1, 2, 3, 4].includes(d.liturgicalClass));
  assert.ok(['first', 'second'].includes(d.vespers.kind));
  assert.ok(d.titlePt !== undefined);
  results.dias++;
}
const imac = await repo.getDay('2026-12-08');
assert.equal(imac.titleLa, 'In Conceptione Immaculata Beatæ Mariæ Virginis');
assert.equal(imac.liturgicalClass, 1);
assert.equal(imac.color, 'white');

// ---- bordas
assert.equal(await repo.getOffice('2024-12-31', 1), null, 'antes do período');
assert.equal(await repo.getOffice('2046-01-01', 1), null, 'depois do período');
assert.equal(await repo.getOffice('2026-13-40', 1), null, 'data inválida');
assert.equal(await repo.getOffice('2026-11-17', 8), null, 'hora inválida');
assert.equal(await repo.getOffice("2026-11-17' OR 1=1 --", 1), null, 'texto malicioso');
assert.equal(await repo.covers('2030-06-01'), true);
assert.equal(await repo.covers('2050-06-01'), false);
assert.equal(await repo.getDay('2050-01-01'), null);

// ---- tempo de uma hora "fria" (cache vazio) e "quente"
const fresh = new BreviarioRepository(adapter);
let s = performance.now(); const m1 = await fresh.getOffice('2026-12-24', 0); const coldMatins = performance.now() - s;
s = performance.now(); await fresh.getOffice('2026-12-24', 0); const warmMatins = performance.now() - s;
const words = Object.values(statusSummary(m1)).reduce((a, b) => a + b, 0);

const T = Object.values(results.statusPorPalavra).reduce((a, b) => a + b, 0);
console.log(JSON.stringify({
  horas_conferidas: results.horas,
  dias_conferidos: results.dias,
  falhas: results.falhas.length,
  exemplos_de_falha: results.falhas,
  status_por_palavra_pct: Object.fromEntries(Object.entries(results.statusPorPalavra).map(([k, v]) => [k, +(100 * v / T).toFixed(2)])),
  ms_por_hora_media: +(ms / results.horas).toFixed(2),
  ms_primeiras_200_horas_media: +(cold.reduce((a, b) => a + b, 0) / cold.length).toFixed(2),
  matinas_24_12_fria_ms: +coldMatins.toFixed(1),
  matinas_24_12_quente_ms: +warmMatins.toFixed(2),
  matinas_24_12_palavras: words,
  consultas_sql: queries,
}, null, 1));
process.exit(results.falhas.length ? 1 : 0);
