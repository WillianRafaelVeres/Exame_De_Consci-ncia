"""Etapa 3 — monta o banco SQLite do Breviário a partir do cache gerado (variante ptla).

Cada texto é guardado uma única vez (a eliminação de repetições é feita aqui, em memória;
o banco não tem índices UNIQUE, que duplicariam o texto e dobrariam o tamanho):
  line    uma linha (texto + estilos), em qualquer idioma
  block   um bloco do ofício (Início, Salmos, Hino...): ids das linhas latinas e portuguesas,
          mais o status de tradução de cada linha portuguesa (ver status.py)
  hour    sequência de blocos de uma hora
  header  cabeçalho do dia (festa, classe, comemorações)
  office  (data, hora) -> hour + header

Uso: python -I build_db.py [--start AAAA-MM-DD] [--end AAAA-MM-DD] [--out caminho.db] [--workers N]
"""
import argparse
import datetime as dt
import gzip
import json
import os
import sqlite3
import sys
import time
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402
import parse  # noqa: E402
import status  # noqa: E402
from generate import cache_path, dates  # noqa: E402

SCHEMA = """
CREATE TABLE meta   (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE line   (id INTEGER PRIMARY KEY, kind TEXT NOT NULL, runs TEXT NOT NULL);
CREATE TABLE block  (id INTEGER PRIMARY KEY, la TEXT NOT NULL, pt TEXT NOT NULL, pt_status TEXT NOT NULL);
CREATE TABLE hour   (id INTEGER PRIMARY KEY, blocks TEXT NOT NULL);
CREATE TABLE header (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE office (date TEXT NOT NULL, hour INTEGER NOT NULL, hour_id INTEGER NOT NULL,
                     header_id INTEGER NOT NULL, PRIMARY KEY (date, hour)) WITHOUT ROWID;
"""


def dumps(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))


def _load(job):
    iso, hour_idx = job
    d = dt.date.fromisoformat(iso)
    path = cache_path('ptla', d, config.HOURS[hour_idx])
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        h = parse.parse_hour(f.read())
    blocks = []
    for b in h['blocks']:
        blocks.append((
            [(l['kind'], dumps(l['runs'])) for l in b['la']],
            [(l['kind'], dumps(l['runs'])) for l in b['pt']],
            status.classify_block(b),
        ))
    return iso, hour_idx, dumps(h['header']), blocks


class Interner:
    def __init__(self):
        self.ids = {}
        self.rows = []

    def get(self, key, row):
        i = self.ids.get(key)
        if i is None:
            i = len(self.rows) + 1
            self.ids[key] = i
            self.rows.append(row)
        return i


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--start', default=config.DEFAULT_START)
    ap.add_argument('--end', default=config.DEFAULT_END)
    ap.add_argument('--out', default=str(config.BUILD / 'breviario.db'))
    ap.add_argument('--workers', type=int, default=max(1, (os.cpu_count() or 2) - 4))
    args = ap.parse_args()

    jobs = [(d.isoformat(), i) for d in dates(args.start, args.end) for i in range(len(config.HOURS))]
    missing = [j for j in jobs if not cache_path('ptla', dt.date.fromisoformat(j[0]), config.HOURS[j[1]]).exists()]
    if missing:
        sys.exit(f'{len(missing)} horas ainda não geradas (ex.: {missing[0]}). Rode generate.py antes.')

    lines, blocks, hours, headers = Interner(), Interner(), Interner(), Interner()
    office = []
    status_count = {}
    t0 = time.time()
    detector = status.CorpusDetector()
    refined = {}   # runs (JSON) -> 'e' / 'l' / None

    def refine(st, pt):
        if 't' not in st:
            return st
        out = list(st)
        for i, c in enumerate(st):
            if c == 't':
                r = pt[i][1]
                if r not in refined:
                    refined[r] = detector.status(''.join(t for _, t in json.loads(r)))
                if refined[r]:
                    out[i] = refined[r]
        return ''.join(out)

    with Pool(args.workers) as pool:
        for n, (iso, hidx, header, hblocks) in enumerate(pool.imap(_load, jobs, chunksize=8), 1):
            bids = []
            for la, pt, st in hblocks:
                st = refine(st, pt)
                la_ids = ','.join(str(lines.get(r, (k, r))) for k, r in la)
                pt_ids = ','.join(str(lines.get(r, (k, r))) for k, r in pt)
                bids.append(blocks.get((la_ids, pt_ids, st), (la_ids, pt_ids, st)))
                for c in st:
                    status_count[c] = status_count.get(c, 0) + 1
            hkey = ','.join(map(str, bids))
            hid = hours.get(hkey, (hkey,))
            hdid = headers.get(header, (header,))
            office.append((iso, hidx, hid, hdid))
            if n % 5000 == 0:
                print(f'{n}/{len(jobs)} horas lidas ({(time.time() - t0) / 60:.1f} min)', flush=True)

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix('.tmp')
    if tmp.exists():
        tmp.unlink()
    db = sqlite3.connect(tmp)
    db.executescript('PRAGMA journal_mode=OFF; PRAGMA synchronous=OFF; PRAGMA page_size=4096;')
    db.executescript(SCHEMA)
    db.executemany('INSERT INTO line VALUES (?,?,?)', ((i, k, r) for i, (k, r) in enumerate(lines.rows, 1)))
    db.executemany('INSERT INTO block VALUES (?,?,?,?)', ((i, *b) for i, b in enumerate(blocks.rows, 1)))
    db.executemany('INSERT INTO hour VALUES (?,?)', ((i, *h) for i, h in enumerate(hours.rows, 1)))
    db.executemany('INSERT INTO header VALUES (?,?)', ((i, *h) for i, h in enumerate(headers.rows, 1)))
    db.executemany('INSERT INTO office VALUES (?,?,?,?)', office)
    meta = {
        'schema_version': config.SCHEMA_VERSION,
        'parser_version': config.PARSER_VERSION,
        'do_commit': config.DO_COMMIT,
        'engine_id': config.ENGINE_ID,
        'do_patches': ','.join(p.name for p in config.PATCHES),
        'do_version': config.DO_VERSION,
        'hours': ','.join(config.HOURS),
        'range_start': args.start,
        'range_end': args.end,
        'built_at': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
        'pt_status_counts': dumps(status_count),
        'pt_status_legend': ('t=traduzido (não revisado), l=latim (pendente), m=misto (pendente), '
                             'e=inglês num arquivo português (pendente), n=neutro'),
    }
    db.executemany('INSERT INTO meta VALUES (?,?)', ((k, str(v)) for k, v in meta.items()))
    db.commit()
    db.execute('VACUUM')
    db.close()
    os.replace(tmp, out)
    size = out.stat().st_size
    print(dumps({'db': str(out), 'bytes': size, 'MB': round(size / 1048576, 2),
                 'office_rows': len(office), 'lines': len(lines.rows), 'blocks': len(blocks.rows),
                 'hours': len(hours.rows), 'headers': len(headers.rows),
                 'pt_status': status_count, 'minutes': round((time.time() - t0) / 60, 1)}))


if __name__ == '__main__':
    main()
