"""Etapa 3 — verifica que o banco reproduz exatamente o que o motor do DO gerou.

Para cada (data, hora) do período:
  1. remonta a hora a partir do banco (cabeçalho, blocos, linhas, estilos);
  2. compara com a análise do HTML em cache (mesma estrutura, mesmos estilos);
  3. compara o texto puro com um extrator independente (tools/breviario/poc/extract_pairs.py),
     para pegar erros do próprio analisador;
  4. confere que todo status de tradução tem uma linha portuguesa correspondente.

Uso: python -I verify.py [--db caminho] [--start ...] [--end ...] [--workers N]
Sai com código 1 se houver qualquer diferença.
"""
import argparse
import datetime as dt
import gzip
import json
import os
import re
import sqlite3
import sys
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent / 'poc'))
import config  # noqa: E402
import parse  # noqa: E402
from generate import cache_path, dates  # noqa: E402
import extract_pairs  # noqa: E402

_DB = None


def _init(db_path):
    global _DB
    _DB = sqlite3.connect(f'file:{db_path}?mode=ro', uri=True)


def rebuild(db, iso, hidx):
    row = db.execute('SELECT hour_id, header_id FROM office WHERE date=? AND hour=?', (iso, hidx)).fetchone()
    if not row:
        return None
    hid, hdid = row
    header = json.loads(db.execute('SELECT data FROM header WHERE id=?', (hdid,)).fetchone()[0])
    bids = [int(x) for x in db.execute('SELECT blocks FROM hour WHERE id=?', (hid,)).fetchone()[0].split(',')]
    blocks = []
    for bid in bids:
        la, pt, st = db.execute('SELECT la, pt, pt_status FROM block WHERE id=?', (bid,)).fetchone()

        def lines(ids):
            if not ids:
                return []
            out = []
            for i in ids.split(','):
                k, r = db.execute('SELECT kind, runs FROM line WHERE id=?', (int(i),)).fetchone()
                out.append({'kind': k, 'runs': json.loads(r)})
            return out
        b = {'la': lines(la), 'pt': lines(pt)}
        if len(st) != len(b['pt']):
            raise AssertionError(f'bloco {bid}: {len(st)} status para {len(b["pt"])} linhas')
        blocks.append(b)
    return {'header': header, 'blocks': blocks}


_WS = re.compile(r'\s+')


def _plain_cell(lines):
    return _WS.sub(' ', ' '.join(parse.plain(l) for l in lines)).strip()


def _check(job):
    iso, hidx = job
    d = dt.date.fromisoformat(iso)
    path = cache_path('ptla', d, config.HOURS[hidx])
    html = gzip.open(path, 'rt', encoding='utf-8').read()
    expected = parse.parse_hour(html)
    got = rebuild(_DB, iso, hidx)
    if got is None:
        return job, 'ausente no banco'
    if got != expected:
        return job, 'estrutura ou estilo diferente'
    # extrator independente (texto puro, por bloco)
    tmp_pairs = extract_pairs.TableText()
    tmp_pairs.feed(html)
    rows = [r for r in tmp_pairs.rows if r]
    if len(rows) != len(got['blocks']):
        return job, f'número de blocos: extrator={len(rows)} banco={len(got["blocks"])}'
    for k, (r, b) in enumerate(zip(rows, got['blocks'])):
        for side, cell in zip(('la', 'pt'), r + [''] * (2 - len(r))):
            a = _WS.sub(' ', cell).strip()
            c = _plain_cell(b[side])
            if a != c:
                return job, f'texto diferente no bloco {k + 1} ({side}): «{a[:60]}» x «{c[:60]}»'
    return job, None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--db', default=str(config.BUILD / 'breviario.db'))
    ap.add_argument('--start', default=config.DEFAULT_START)
    ap.add_argument('--end', default=config.DEFAULT_END)
    ap.add_argument('--workers', type=int, default=max(1, (os.cpu_count() or 2) - 4))
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    jobs = [(d.isoformat(), i) for d in dates(args.start, args.end) for i in range(len(config.HOURS))]
    bad = []
    with Pool(args.workers, initializer=_init, initargs=(args.db,)) as pool:
        for n, (job, err) in enumerate(pool.imap_unordered(_check, jobs, chunksize=16), 1):
            if err:
                bad.append((job, err))
                if len(bad) <= 20:
                    print('DIFERENÇA', job[0], config.HOURS[job[1]], err, flush=True)
            if n % 10000 == 0:
                print(f'{n}/{len(jobs)} conferidas, {len(bad)} diferenças', flush=True)
    print(json.dumps({'checked': len(jobs), 'differences': len(bad)}))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
