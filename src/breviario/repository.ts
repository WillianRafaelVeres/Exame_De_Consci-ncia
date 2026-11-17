/**
 * Breviário — leitura do banco do Ofício (Etapa 8).
 *
 * Este módulo NÃO depende do expo-sqlite nem do React Native: recebe um adaptador com duas
 * funções (getFirst/getAll). Assim as mesmas consultas rodam no app (database.ts, expo-sqlite) e
 * nos testes em Node (tools/breviario/app/testar_repositorio.mjs, node:sqlite).
 *
 * Formato do banco: docs/breviario/formato-do-banco.md. O banco vem de
 * tools/breviario/traducao/aplicar.py (breviario-app.db), exportado por tools/breviario/app/exportar.py.
 *
 * Só usa sintaxe TypeScript "apagável" (sem enum, namespace etc.), para o Node rodar o arquivo direto.
 */

// ---------------------------------------------------------------- tipos

/** Adaptador mínimo de banco: o app usa expo-sqlite; os testes, node:sqlite. */
export interface SqlAdapter {
  getFirst<T>(sql: string, params: readonly (string | number)[]): Promise<T | null>;
  getAll<T>(sql: string, params: readonly (string | number)[]): Promise<T[]>;
}

/** Índice da hora: 0 Matinas … 7 Completas (coluna office.hour). */
export type HourIndex = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const HOUR_IDS = ['Matutinum', 'Laudes', 'Prima', 'Tertia', 'Sexta', 'Nona', 'Vespera', 'Completorium'] as const;
export const HOUR_NAMES_PT = ['Matinas', 'Laudes', 'Prima', 'Terça', 'Sexta', 'Noa', 'Vésperas', 'Completas'] as const;

/** Um trecho de texto com estilo: marcas separadas por ponto ("red.b.i.z+2"); "" = normal. */
export type Run = [style: string, text: string];

export type LineKind =
  | 'heading' | 'initial' | 'versicle' | 'response' | 'antiphon' | 'verse'
  | 'title' | 'rubric' | 'labeled' | 'text';

export interface Line {
  kind: LineKind;
  runs: Run[];
}

/**
 * Status de cada linha portuguesa (banco do app):
 *  t tradução do DO, não revisada · r rascunho de tradução por IA, não revisado · a revisado e aprovado
 *  l/m/e lacuna (o app mostra o latim) · n neutro (números, referências)
 */
export type PtStatus = 't' | 'r' | 'a' | 'l' | 'm' | 'e' | 'n';

export interface Block {
  id: number;
  la: Line[];
  pt: Line[];
  ptStatus: PtStatus[];
}

export interface Header {
  title: Run[];
  commemorations: Run[][];
}

export interface OfficeHour {
  date: string;          // AAAA-MM-DD
  hour: HourIndex;
  header: Header;
  blocks: Block[];
}

export type LiturgicalColor = 'white' | 'red' | 'green' | 'violet' | 'rose' | 'black';
export type Season =
  | 'adventus' | 'nativitatis' | 'epiphaniae' | 'post_epiphaniam' | 'septuagesimae'
  | 'quadragesimae' | 'passionis' | 'paschale' | 'post_pentecosten';

export interface Celebration {
  titleLa: string;
  /** Nome em português (não revisado); null = mostrar o latim. */
  titlePt: string | null;
  rankLa: string;
  color: LiturgicalColor;
  commemorations: { la: string; pt: string | null }[];
}

export interface Day extends Celebration {
  date: string;
  week: string;
  season: Season;
  office: string;
  liturgicalClass: 1 | 2 | 3 | 4;
  vespers: Celebration & {
    kind: 'first' | 'second';
    office: string;
    noteLa: string;
  };
}

export interface DbInfo {
  schemaVersion: number;
  rangeStart: string;
  rangeEnd: string;
  engineId: string;
  builtAt: string;
  ptLayerBuiltAt: string | null;
  ptDrafts: number;
  ptReviews: number;
  /** versão do pacote de atualização aplicado (0 = só o banco empacotado) */
  contentVersion: number;
}

/**
 * Pacote de atualização de conteúdo (Etapa 11): diferenças da coluna portuguesa e dos nomes em
 * relação ao banco empacotado, geradas por tools/breviario/app/gerar_atualizacao.py e enviadas
 * junto com o código (EAS Update). Só vale para o banco cujo SHA-256 é `base`.
 */
export interface ContentPatch {
  base: string;
  version: number;
  builtAt?: string;
  ptLayerBuiltAt?: string;
  reviews?: number;
  /** linhas novas: [kind, runs em JSON]; referenciadas como -1, -2, … em `blocks` */
  lines: [string, string][];
  /**
   * id do bloco -> [ids das linhas portuguesas separados por vírgula, pt_status], ou só o pt_status
   * quando as linhas não mudaram (aprovações)
   */
  blocks: Record<string, [string, string] | string>;
  /** id do nome -> nome em português */
  names: Record<string, string | null>;
}

// ---------------------------------------------------------------- utilidades

const PENDING = new Set<PtStatus>(['l', 'm', 'e']);

/** A linha portuguesa é lacuna? (o app deve mostrar o latim no lugar) */
export function isPending(status: PtStatus): boolean {
  return PENDING.has(status);
}

/** Texto puro de uma linha (sem estilos). */
export function plainText(line: Line): string {
  return line.runs.map((r) => r[1]).join('');
}

/** As colunas latina e portuguesa do bloco se correspondem linha a linha? */
export function isPairable(block: Block): boolean {
  return block.la.length === block.pt.length && block.la.every((l, i) => l.kind === block.pt[i].kind);
}

/**
 * A linha portuguesa i, pronta para exibir: o português, ou — numa lacuna — a linha latina
 * correspondente (nunca o inglês que o DO às vezes deixa num arquivo português).
 */
export function displayPtLine(block: Block, i: number): { line: Line; status: PtStatus; fromLatin: boolean } {
  const status = block.ptStatus[i];
  const line = block.pt[i];
  if (status === 'e') {
    const la = isPairable(block) ? block.la[i] : null;
    return { line: la ?? { kind: line.kind, runs: [] }, status, fromLatin: true };
  }
  return { line, status, fromLatin: PENDING.has(status) };
}

/** Quantas palavras de cada status há numa hora (para o indicador "em revisão" / cobertura). */
export function statusSummary(office: OfficeHour): Record<PtStatus, number> {
  const out: Record<PtStatus, number> = { t: 0, r: 0, a: 0, l: 0, m: 0, e: 0, n: 0 };
  for (const b of office.blocks) {
    b.pt.forEach((line, i) => {
      const words = plainText(line).match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
      out[b.ptStatus[i]] += words;
    });
  }
  return out;
}

function ids(csv: string): number[] {
  return csv ? csv.split(',').map(Number) : [];
}

function placeholders(n: number): string {
  return new Array(n).fill('?').join(',');
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------- repositório

interface NameRow { id: number; la: string; pt: string | null }

export class BreviarioRepository {
  private readonly db: SqlAdapter;
  private readonly lines = new Map<number, Line>();
  private readonly blocks = new Map<number, Block>();
  private readonly headers = new Map<number, Header>();
  private names: Map<number, NameRow> | null = null;
  private info: DbInfo | null = null;
  /** limite do cache de linhas (as linhas do ordinário e do saltério se repetem muito) */
  private readonly maxLines: number;
  private readonly patch: ContentPatch | null;

  /**
   * @param options.patch pacote de atualização de conteúdo; só é usado se `patch.base` for igual a
   *   `options.baseSha256` (o SHA-256 do banco aberto). Caso contrário, é ignorado.
   */
  constructor(
    db: SqlAdapter,
    options: { maxCachedLines?: number; patch?: ContentPatch | null; baseSha256?: string } = {},
  ) {
    this.db = db;
    this.maxLines = options.maxCachedLines ?? 20000;
    const p = options.patch;
    this.patch = p && options.baseSha256 && p.base === options.baseSha256 ? p : null;
  }

  /** O pacote de atualização está em uso? */
  get patchVersion(): number {
    return this.patch?.version ?? 0;
  }

  /** Metadados do banco (período coberto, versão, origem). */
  async getInfo(): Promise<DbInfo> {
    if (this.info) return this.info;
    const rows = await this.db.getAll<{ key: string; value: string }>('SELECT key, value FROM meta', []);
    const m = new Map(rows.map((r) => [r.key, r.value]));
    this.info = {
      schemaVersion: Number(m.get('schema_version') ?? 0),
      rangeStart: m.get('range_start') ?? '',
      rangeEnd: m.get('range_end') ?? '',
      engineId: m.get('engine_id') ?? m.get('do_commit') ?? '',
      builtAt: m.get('built_at') ?? '',
      ptLayerBuiltAt: this.patch?.ptLayerBuiltAt || (m.get('pt_layer_built_at') ?? null),
      ptDrafts: Number(m.get('pt_layer_drafts') ?? 0),
      ptReviews: this.patch?.reviews ?? Number(m.get('pt_layer_reviews') ?? 0),
      contentVersion: this.patch?.version ?? 0,
    };
    return this.info;
  }

  /** A data está no período coberto pelo banco? */
  async covers(date: string): Promise<boolean> {
    const info = await this.getInfo();
    return ISO.test(date) && date >= info.rangeStart && date <= info.rangeEnd;
  }

  /** Uma hora do Ofício já montada, ou null se a data estiver fora do período. */
  async getOffice(date: string, hour: HourIndex): Promise<OfficeHour | null> {
    if (!ISO.test(date) || !Number.isInteger(hour) || hour < 0 || hour > 7) return null;
    const row = await this.db.getFirst<{ blocks: string; header_id: number }>(
      'SELECT h.blocks AS blocks, o.header_id AS header_id FROM office o JOIN hour h ON h.id = o.hour_id ' +
        'WHERE o.date = ? AND o.hour = ?',
      [date, hour],
    );
    if (!row) return null;
    const blockIds = ids(row.blocks);
    const [blocks, header] = await Promise.all([this.loadBlocks(blockIds), this.loadHeader(row.header_id)]);
    return { date, hour, header, blocks: blockIds.map((id) => blocks.get(id)!) };
  }

  /** O dia no calendário (festa, classe, cor, comemorações, Vésperas). */
  async getDay(date: string): Promise<Day | null> {
    const days = await this.getDays(date, date);
    return days[0] ?? null;
  }

  /** Os dias de um intervalo (inclusive), em ordem. */
  async getDays(start: string, end: string): Promise<Day[]> {
    if (!ISO.test(start) || !ISO.test(end)) return [];
    const rows = await this.db.getAll<DayRow>(
      'SELECT * FROM day WHERE date BETWEEN ? AND ? ORDER BY date',
      [start, end],
    );
    const names = await this.loadNames();
    return rows.map((r) => toDay(r, names));
  }

  /** Esvazia os caches (por exemplo, depois de trocar o banco). */
  clearCache(): void {
    this.lines.clear();
    this.blocks.clear();
    this.headers.clear();
    this.names = null;
    this.info = null;
  }

  // ------------------------------------------------------------ internos

  private async loadBlocks(blockIds: number[]): Promise<Map<number, Block>> {
    const out = new Map<number, Block>();
    const missing = [...new Set(blockIds)].filter((id) => {
      const b = this.blocks.get(id);
      if (b) out.set(id, b);
      return !b;
    });
    if (missing.length) {
      const rows = await this.db.getAll<{ id: number; la: string; pt: string; pt_status: string }>(
        `SELECT id, la, pt, pt_status FROM block WHERE id IN (${placeholders(missing.length)})`,
        missing,
      );
      if (this.patch) {
        for (const r of rows) {
          const p = this.patch.blocks[String(r.id)];
          if (typeof p === 'string') {
            r.pt_status = p;
          } else if (p) {
            r.pt = p[0];
            r.pt_status = p[1];
          }
        }
      }
      const lineIds = new Set<number>();
      for (const r of rows) {
        for (const id of ids(r.la)) lineIds.add(id);
        for (const id of ids(r.pt)) lineIds.add(id);
      }
      const lines = await this.loadLines([...lineIds]);
      for (const r of rows) {
        const block: Block = {
          id: r.id,
          la: ids(r.la).map((id) => lines.get(id)!),
          pt: ids(r.pt).map((id) => lines.get(id)!),
          ptStatus: [...r.pt_status] as PtStatus[],
        };
        if (block.pt.length !== block.ptStatus.length) {
          throw new Error(`Breviário: bloco ${r.id} com ${block.pt.length} linhas e ${block.ptStatus.length} status`);
        }
        this.blocks.set(r.id, block);
        out.set(r.id, block);
      }
    }
    for (const id of blockIds) {
      if (!out.has(id)) throw new Error(`Breviário: bloco ${id} não encontrado`);
    }
    return out;
  }

  private async loadLines(lineIds: number[]): Promise<Map<number, Line>> {
    const out = new Map<number, Line>();
    const missing: number[] = [];
    for (const id of lineIds) {
      if (id < 0) {
        // linha nova trazida pelo pacote de atualização
        const p = this.patch?.lines[-id - 1];
        if (p) out.set(id, { kind: p[0] as LineKind, runs: JSON.parse(p[1]) as Run[] });
        continue;
      }
      const l = this.lines.get(id);
      if (l) out.set(id, l);
      else missing.push(id);
    }
    // o SQLite aceita no máximo 999 parâmetros por consulta em versões antigas
    for (let i = 0; i < missing.length; i += 500) {
      const part = missing.slice(i, i + 500);
      const rows = await this.db.getAll<{ id: number; kind: LineKind; runs: string }>(
        `SELECT id, kind, runs FROM line WHERE id IN (${placeholders(part.length)})`,
        part,
      );
      for (const r of rows) {
        const line: Line = { kind: r.kind, runs: JSON.parse(r.runs) as Run[] };
        out.set(r.id, line);
        this.lines.set(r.id, line);
      }
    }
    if (this.lines.size > this.maxLines) {
      // cache simples: ao passar do limite, recomeça (os blocos já montados continuam em cache)
      this.lines.clear();
    }
    for (const id of lineIds) {
      if (!out.has(id)) throw new Error(`Breviário: linha ${id} não encontrada`);
    }
    return out;
  }

  private async loadHeader(id: number): Promise<Header> {
    const cached = this.headers.get(id);
    if (cached) return cached;
    const row = await this.db.getFirst<{ data: string }>('SELECT data FROM header WHERE id = ?', [id]);
    if (!row) throw new Error(`Breviário: cabeçalho ${id} não encontrado`);
    const h = JSON.parse(row.data) as Header;
    const header: Header = { title: h.title ?? [], commemorations: h.commemorations ?? [] };
    this.headers.set(id, header);
    return header;
  }

  private async loadNames(): Promise<Map<number, NameRow>> {
    if (this.names) return this.names;
    const rows = await this.db.getAll<NameRow>('SELECT id, la, pt FROM name', []);
    if (this.patch) {
      for (const r of rows) {
        const key = String(r.id);
        if (key in this.patch.names) r.pt = this.patch.names[key];
      }
    }
    this.names = new Map(rows.map((r) => [r.id, r]));
    return this.names;
  }
}

interface DayRow {
  date: string;
  week: string;
  season: Season;
  office: string;
  title: number;
  rank_la: string;
  class: number;
  color: LiturgicalColor;
  commemorations: string;
  vespers_kind: 'first' | 'second';
  vespers_office: string;
  vespers_title: number;
  vespers_rank_la: string;
  vespers_color: LiturgicalColor;
  vespers_commemorations: string;
  vespers_note_la: string;
}

function nameOf(names: Map<number, NameRow>, id: number): { la: string; pt: string | null } {
  const n = names.get(id);
  if (!n) throw new Error(`Breviário: nome ${id} não encontrado`);
  return { la: n.la, pt: n.pt };
}

function toDay(r: DayRow, names: Map<number, NameRow>): Day {
  const title = nameOf(names, r.title);
  const vt = nameOf(names, r.vespers_title);
  return {
    date: r.date,
    week: r.week,
    season: r.season,
    office: r.office,
    liturgicalClass: r.class as 1 | 2 | 3 | 4,
    titleLa: title.la,
    titlePt: title.pt,
    rankLa: r.rank_la,
    color: r.color,
    commemorations: ids(r.commemorations).map((id) => nameOf(names, id)),
    vespers: {
      kind: r.vespers_kind,
      office: r.vespers_office,
      titleLa: vt.la,
      titlePt: vt.pt,
      rankLa: r.vespers_rank_la,
      color: r.vespers_color,
      commemorations: ids(r.vespers_commemorations).map((id) => nameOf(names, id)),
      noteLa: r.vespers_note_la,
    },
  };
}
