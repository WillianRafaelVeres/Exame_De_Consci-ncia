"""Compara duas gerações do motor (pastas de cache) hora a hora, pelo conteúdo analisado.

Serve para provar o efeito de um patch no motor: lista exatamente as (data, hora) que mudaram.

Uso: python -I diff_cache.py PASTA_ANTIGA PASTA_NOVA [--start …] [--end …]
     (ex.: build/breviario/cache/ptla_sem_patches build/breviario/cache/ptla)
"""
import argparse
import gzip
import json
import sys
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import config  # noqa: E402
import parse  # noqa: E402
from generate import dates  # noqa: E402

A = B = None


def _init(a, b):
    global A, B
    A, B = Path(a), Path(b)


def _cmp(job):
    iso, hour = job
    rel = Path(iso[:4]) / iso[5:] / f'{hour}.html.gz'
    pa, pb = parse.parse_hour(gzip.open(A / rel, 'rt', encoding='utf-8').read()), \
        parse.parse_hour(gzip.open(B / rel, 'rt', encoding='utf-8').read())
    if pa == pb:
        return job, None
    title = lambda p: ''.join(t for _, t in p['header']['title'])  # noqa: E731
    la = lambda p: [parse.plain(l) for b in p['blocks'] for l in b['la']]  # noqa: E731
    a, b = la(pa), la(pb)
    removed = [x for x in a if x not in b][:4]
    added = [x for x in b if x not in a][:4]
    return job, {'titulo_antes': title(pa), 'titulo_depois': title(pb),
                 'linhas_latinas_removidas': removed, 'linhas_latinas_novas': added}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('old')
    ap.add_argument('new')
    ap.add_argument('--start', default=config.DEFAULT_START)
    ap.add_argument('--end', default=config.DEFAULT_END)
    ap.add_argument('--workers', type=int, default=6)
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    jobs = [(d.isoformat(), h) for d in dates(args.start, args.end) for h in config.HOURS]
    changed = []
    with Pool(args.workers, initializer=_init, initargs=(args.old, args.new)) as pool:
        for job, diff in pool.imap_unordered(_cmp, jobs, chunksize=32):
            if diff:
                changed.append((job, diff))
    changed.sort()
    for (iso, hour), d in changed:
        print(iso, hour, json.dumps(d, ensure_ascii=False)[:600])
    print(json.dumps({'comparadas': len(jobs), 'mudaram': len(changed)}))


if __name__ == '__main__':
    main()
