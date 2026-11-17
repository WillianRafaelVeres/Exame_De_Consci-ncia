// Etapa 10 — confere o modo de aprendizado (src/breviario/learn.ts) em todas as horas do banco.
//
// Para cada hora: quais blocos recebem explicação, quais ficam sem classificação (e por quê), e se
// as partes obrigatórias de cada hora foram reconhecidas (ex.: Laudes sempre tem Benedictus).
// Uso: node tools/breviario/app/testar_aprendizado.mjs
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { BreviarioRepository } = await import(pathToFileURL(path.join(ROOT, 'src/breviario/repository.ts')).href);
const { sectionOf, learningNotes, SECTIONS, HOUR_GUIDES } = await import(pathToFileURL(path.join(ROOT, 'src/breviario/learn.ts')).href);

const db = new DatabaseSync(path.join(ROOT, 'assets/breviario/breviario.db'), { readOnly: true });
const plain = (o) => (o == null ? o : JSON.parse(JSON.stringify(o)));
const repo = new BreviarioRepository({
  async getFirst(sql, p) { return plain(db.prepare(sql).get(...p) ?? null); },
  async getAll(sql, p) { return plain(db.prepare(sql).all(...p)); },
});

// partes que toda hora deve ter reconhecidas (fora do Tríduo e de Finados, que têm ofícios próprios)
const REQUIRED = {
  0: ['incipit', 'licoes', 'oracao'],
  1: ['incipit', 'salmodia', 'benedictus', 'oracao', 'conclusao'],
  2: ['incipit', 'salmodia', 'martirologio', 'oracao'],
  3: ['incipit', 'salmodia', 'oracao', 'conclusao'],
  4: ['incipit', 'salmodia', 'oracao', 'conclusao'],
  5: ['incipit', 'salmodia', 'oracao', 'conclusao'],
  6: ['incipit', 'salmodia', 'magnificat', 'oracao', 'conclusao'],
  7: ['salmodia', 'nunc_dimittis', 'oracao'],
};

const dates = db.prepare('SELECT date, week, office FROM day ORDER BY date').all();
const unclassified = new Map();
const missing = new Map();
let blocks = 0, notes = 0, hours = 0;
for (const { date, week, office } of dates) {
  // Tríduo Sacro (ofício próprio, despojado) e Finados (Ofício dos Defuntos; em 3/11 quando 2/11 é domingo)
  const special = /Quad6-[456]/.test(office) || /Sancti\/11-0[23]/.test(office);
  for (let h = 0; h < 8; h++) {
    const o = await repo.getOffice(date, h);
    hours++;
    const keys = learningNotes(o.blocks);
    notes += keys.filter(Boolean).length;
    const found = new Set(o.blocks.map(sectionOf).filter(Boolean));
    o.blocks.forEach((b) => {
      blocks++;
      if (!sectionOf(b)) {
        const t = b.la[0] ? `[${b.la[0].kind}] ${b.la[0].runs.map((r) => r[1]).join('').slice(0, 60)}` : '(vazio)';
        unclassified.set(t, (unclassified.get(t) ?? 0) + 1);
      }
    });
    if (!special) {
      for (const req of REQUIRED[h]) {
        if (!found.has(req)) {
          const k = `${h}:${req}`;
          if (!missing.has(k)) missing.set(k, []);
          if (missing.get(k).length < 3) missing.get(k).push(date);
        }
      }
    }
  }
}
for (const k of Object.keys(SECTIONS)) if (!SECTIONS[k].title || SECTIONS[k].text.length < 40) throw new Error(`seção ${k} sem texto`);
for (let h = 0; h < 8; h++) if (!HOUR_GUIDES[h]?.parts?.length) throw new Error(`hora ${h} sem guia`);
console.log(JSON.stringify({
  horas: hours,
  blocos: blocks,
  explicacoes_mostradas: notes,
  blocos_sem_explicacao: [...unclassified.values()].reduce((a, b) => a + b, 0),
  tipos_sem_explicacao: [...unclassified.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25),
  partes_obrigatorias_nao_reconhecidas: Object.fromEntries(missing),
}, null, 1));
process.exit(missing.size ? 1 : 0);
