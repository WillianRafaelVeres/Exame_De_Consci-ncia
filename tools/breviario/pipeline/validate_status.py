"""Etapa 3 — valida a detecção de tradução pendente.

Compara, para cada (data, hora), a geração usada no app (ptla: reserva em latim) com a
geração que o site mostra (pten: reserva em inglês). Toda linha portuguesa que muda entre as
duas veio do idioma de reserva, ou seja, NÃO tem tradução. Essas linhas precisam estar
marcadas como pendentes (l, m ou e) no status calculado. Também conta o contrário: linhas
pendentes que são iguais nas duas gerações (latim nos dois casos, ou inglês colado num
arquivo português).

Uso: python -I validate_status.py --start 2026-01-01 --end 2026-12-31 [--workers N]
"""
import argparse
import collections
import datetime as dt
import difflib
import gzip
import json
import os
import sys
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402
import parse  # noqa: E402
import status  # noqa: E402
from generate import cache_path, dates  # noqa: E402


def _load(job):
    iso, hidx = job
    d = dt.date.fromisoformat(iso)
    h = config.HOURS[hidx]
    a = parse.parse_hour(gzip.open(cache_path('ptla', d, h), 'rt', encoding='utf-8').read())
    b = parse.parse_hour(gzip.open(cache_path('pten', d, h), 'rt', encoding='utf-8').read())
    res = {'structure': len(a['blocks']) == len(b['blocks']), 'fallback': [], 'same_pending': []}
    if not res['structure']:
        return job, res, []
    rows = []
    for ba, bb in zip(a['blocks'], b['blocks']):
        st = status.classify_block(ba)
        pa = [parse.plain(l) for l in ba['pt']]
        pb = [parse.plain(l) for l in bb['pt']]
        changed = [True] * len(pa)
        for tag, i1, i2, _, _ in difflib.SequenceMatcher(a=pa, b=pb, autojunk=False).get_opcodes():
            if tag == 'equal':
                for i in range(i1, i2):
                    changed[i] = False
        rows.append((pa, st, changed))
    return job, res, rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--start', required=True)
    ap.add_argument('--end', required=True)
    ap.add_argument('--workers', type=int, default=max(1, (os.cpu_count() or 2) - 4))
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    det = status.CorpusDetector()
    jobs = [(d.isoformat(), i) for d in dates(args.start, args.end) for i in range(len(config.HOURS))]
    c = collections.Counter()
    misses = []
    extra = collections.Counter()
    with Pool(args.workers) as pool:
        for job, res, rows in pool.imap_unordered(_load, jobs, chunksize=8):
            if not res['structure']:
                c['estrutura_diferente'] += 1
                continue
            for pa, st, changed in rows:
                st = ''.join(det.status(t) or 't' if s == 't' else s for t, s in zip(pa, st))
                for text, s, ch in zip(pa, st, changed):
                    if ch and s == 'n':
                        c['reserva_neutra'] += 1
                    elif ch:
                        c['reserva_total'] += 1
                        if s in 'lme':
                            c['reserva_detectada'] += 1
                        else:
                            c['reserva_nao_detectada'] += 1
                            if len(misses) < 30:
                                misses.append(f'{job[0]} {config.HOURS[job[1]]}: {text[:110]}')
                    elif s in 'lme':
                        c['pendente_igual_nas_duas'] += 1
                        extra[text[:80]] += 1
                    else:
                        c[f'igual_{s}'] += 1
    total = c['reserva_total']
    c['recall_%'] = round(100 * c['reserva_detectada'] / total, 3) if total else None
    print(json.dumps(dict(c), ensure_ascii=False, indent=1))
    if misses:
        print('\nLinhas da reserva NÃO detectadas (amostra):')
        for m in misses:
            print('  ', m)
    print('\nPendentes iguais nas duas gerações (mais frequentes):')
    for t, n in extra.most_common(15):
        print(f'  {n:5}  {t}')


if __name__ == '__main__':
    main()
