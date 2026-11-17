"""Etapa 6 — gera com o motor corrigido só as horas que os patches podem mudar, e compara.

Gerar as 61.360 horas de novo leva de 4h30 (8 processos) a mais de 36 h (1 processo, prioridade
mínima). Quando a máquina não pode ficar ocupada, este programa gera só:

  - as 8 horas dos dias afetados e dos vizinhos (concorrência de Vésperas);
  - Matinas de todo Sábado de Nossa Senhora (o patch 0002 muda a escolha das lições transferidas);
  - Matinas, Laudes e Vésperas de 11 a 14 de janeiro de todos os anos (patch 0002);
  - uma amostra aleatória fixa de outras horas (semente 2026),

grava em build/breviario/cache/ptla (cache do motor corrigido) e compara com a geração sem patches
(build/breviario/cache/ptla_sem_patches). Depois, com --completar, copia da geração sem patches as
horas que não podem ter mudado, para o cache ficar completo.

Uso: python -I patch_subset.py [--workers 1] [--amostra 600]
     python -I patch_subset.py --completar
"""
import argparse
import datetime as dt
import gzip
import json
import random
import shutil
import sqlite3
import sys
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import config  # noqa: E402
import parse  # noqa: E402
from generate import _run, cache_path, dates  # noqa: E402

OLD = config.CACHE / 'ptla_sem_patches'
AFFECTED = ['2027-04-05', '2032-04-05', '2038-05-03', '2038-06-25', '2030-01-12', '2036-01-12', '2041-01-12']
REPORT = config.BUILD / 'patch_subset.json'


def subset(n_sample):
    conn = sqlite3.connect(f'file:{config.BUILD / "breviario.etapa3.db"}?mode=ro', uri=True)
    sat = [d for (d,) in conn.execute(
        "SELECT d.date FROM day d JOIN name n ON n.id = d.title WHERE n.la = 'Sanctæ Mariæ Sabbato'")] \
        if conn.execute("SELECT name FROM sqlite_master WHERE name='day'").fetchone() else []
    if not sat:
        conn = sqlite3.connect(f'file:{config.BUILD / "breviario.db"}?mode=ro', uri=True)
        sat = [d for (d,) in conn.execute(
            "SELECT d.date FROM day d JOIN name n ON n.id = d.title WHERE n.la = 'Sanctæ Mariæ Sabbato'")]
    jobs = set()
    for iso in AFFECTED:
        d = dt.date.fromisoformat(iso)
        for k in (-1, 0, 1):
            for h in config.HOURS:
                jobs.add(((d + dt.timedelta(days=k)).isoformat(), h))
    for iso in sat:
        jobs.add((iso, 'Matutinum'))
    for y in range(int(config.DEFAULT_START[:4]), int(config.DEFAULT_END[:4]) + 1):
        for day in (11, 12, 13, 14):
            for h in ('Matutinum', 'Laudes', 'Vespera'):
                jobs.add((dt.date(y, 1, day).isoformat(), h))
    every = [(d.isoformat(), h) for d in dates(config.DEFAULT_START, config.DEFAULT_END) for h in config.HOURS]
    rnd = random.Random(2026)
    jobs.update(rnd.sample(every, n_sample))
    return sorted(jobs)


def same(iso, hour):
    d = dt.date.fromisoformat(iso)
    a = gzip.open(OLD / cache_path('x', d, hour).relative_to(config.CACHE / 'x'), 'rt', encoding='utf-8').read()
    b = gzip.open(cache_path('ptla', d, hour), 'rt', encoding='utf-8').read()
    return parse.parse_hour(a) == parse.parse_hour(b)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--workers', type=int, default=1)
    ap.add_argument('--amostra', type=int, default=600)
    ap.add_argument('--completar', action='store_true')
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    stamp = config.CACHE / 'ptla' / 'DO_COMMIT'
    if not stamp.exists() or stamp.read_text().strip() != config.ENGINE_ID:
        sys.exit('o cache ptla não é do motor corrigido atual')
    if args.completar:
        rep = json.loads(REPORT.read_text(encoding='utf-8'))
        if rep['mudaram_fora_dos_dias_afetados']:
            sys.exit('há mudanças fora dos dias afetados: não completo o cache')
        n = 0
        for d in dates(config.DEFAULT_START, config.DEFAULT_END):
            for h in config.HOURS:
                dst = cache_path('ptla', d, h)
                if not dst.exists():
                    if d.isoformat() in {x for x in AFFECTED}:
                        sys.exit(f'falta gerar {d} {h} (dia afetado)')
                    dst.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(OLD / dst.relative_to(config.CACHE / 'ptla'), dst)
                    n += 1
        print(f'{n} horas copiadas da geração sem patches (não podiam mudar)')
        return
    jobs = subset(args.amostra)
    todo = [('ptla', iso, h) for iso, h in jobs if not cache_path('ptla', dt.date.fromisoformat(iso), h).exists()]
    print(f'{len(jobs)} horas no subconjunto; {len(todo)} a gerar', flush=True)
    with Pool(args.workers) as pool:
        for i, res in enumerate(pool.imap_unordered(_run, todo), 1):
            if i % 100 == 0:
                print(f'{i}/{len(todo)}', flush=True)
    # comparar tudo o que existe no cache corrigido (subconjunto + o que a geração completa já fez)
    have = [(d.isoformat(), h) for d in dates(config.DEFAULT_START, config.DEFAULT_END) for h in config.HOURS
            if cache_path('ptla', d, h).exists()]
    changed = [(iso, h) for iso, h in have if not same(iso, h)]
    outside = [x for x in changed if x[0] not in AFFECTED]
    rep = {'comparadas': len(have), 'mudaram': changed, 'mudaram_fora_dos_dias_afetados': outside,
           'subconjunto': len(jobs)}
    REPORT.write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({'comparadas': len(have), 'mudaram': len(changed), 'fora_dos_dias_afetados': len(outside)}))
    for x in changed:
        print('mudou', *x)


if __name__ == '__main__':
    main()
