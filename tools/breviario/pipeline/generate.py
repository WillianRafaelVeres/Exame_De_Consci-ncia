"""Etapa 3 — gera, com o motor do Divinum Officium, o HTML de cada hora de cada dia
e guarda em cache comprimido (build/breviario/cache/<variante>/<ano>/<MM-DD>/<Hora>.html.gz).

Só gera o que ainda não está no cache para o commit fixado do DO. Erros (código de saída,
mensagens em stderr, saída vazia) vão para build/breviario/cache/<variante>/errors.jsonl.

Uso:
  python -I generate.py [--start AAAA-MM-DD] [--end AAAA-MM-DD] [--variant ptla|pten] [--workers N]
"""
import argparse
import datetime as dt
import gzip
import json
import os
import subprocess
import sys
import time
from multiprocessing import Pool
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import config  # noqa: E402


def _perl_path(p):
    """O Perl do Git for Windows separa PERL5LIB com ':'; caminhos 'C:\\...' precisam virar '/c/...'."""
    s = str(p).replace('\\', '/')
    if os.name == 'nt' and len(s) > 1 and s[1] == ':':
        s = '/' + s[0].lower() + s[2:]
    return s


def cache_path(variant, date, hour):
    return config.CACHE / variant / f'{date:%Y}' / f'{date:%m-%d}' / f'{hour}.html.gz'


def _run(job):
    variant, iso, hour = job
    date = dt.date.fromisoformat(iso)
    out = cache_path(variant, date, hour)
    if out.exists():
        return ('cached', job, None)
    v = config.VARIANTS[variant]
    qs = (f'command=pray{hour}&date1={date:%m-%d-%Y}'
          f'&version={config.DO_VERSION.replace(" ", "%20")}'
          f'&lang1={v["lang1"]}&lang2={v["lang2"]}&langfb={v["langfb"]}')
    env = dict(os.environ, REQUEST_METHOD='GET', QUERY_STRING=qs, PERL5LIB=_perl_path(config.PERL5LIB))
    t0 = time.time()
    p = subprocess.run(['perl', 'officium.pl'], cwd=config.ENGINE_DIR, env=env,
                       capture_output=True, timeout=180)
    ms = int((time.time() - t0) * 1000)
    stdout = p.stdout.decode('utf-8', errors='replace')
    stderr = p.stderr.decode('utf-8', errors='replace').strip()
    problem = None
    if p.returncode != 0:
        problem = f'exit {p.returncode}'
    elif stderr:
        problem = 'stderr'
    elif 'class="contrastbg"' not in stdout:
        problem = 'sem tabela de conteúdo'
    if problem:
        return ('error', job, {'problem': problem, 'stderr': stderr[:2000], 'ms': ms})
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix('.tmp')
    with gzip.open(tmp, 'wt', encoding='utf-8', compresslevel=6) as f:
        f.write(stdout)
    os.replace(tmp, out)
    return ('ok', job, {'ms': ms})


def dates(start, end):
    d = dt.date.fromisoformat(start)
    e = dt.date.fromisoformat(end)
    while d <= e:
        yield d
        d += dt.timedelta(days=1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--start', default=config.DEFAULT_START)
    ap.add_argument('--end', default=config.DEFAULT_END)
    ap.add_argument('--variant', default='ptla', choices=sorted(config.VARIANTS))
    ap.add_argument('--workers', type=int, default=max(1, (os.cpu_count() or 2) - 4))
    args = ap.parse_args()

    stamp = config.CACHE / args.variant / 'DO_COMMIT'
    stamp.parent.mkdir(parents=True, exist_ok=True)
    if stamp.exists() and stamp.read_text().strip() != config.ENGINE_ID:
        sys.exit(f'Cache de {args.variant} é de outra versão do motor (commit ou patches). Apague {stamp.parent} antes.')
    stamp.write_text(config.ENGINE_ID)

    jobs = [(args.variant, d.isoformat(), h) for d in dates(args.start, args.end) for h in config.HOURS]
    errors_file = config.CACHE / args.variant / 'errors.jsonl'
    counts = {'ok': 0, 'cached': 0, 'error': 0}
    t0 = time.time()
    with Pool(args.workers) as pool, open(errors_file, 'a', encoding='utf-8') as ef:
        for i, (status, job, info) in enumerate(pool.imap_unordered(_run, jobs, chunksize=4), 1):
            counts[status] += 1
            if status == 'error':
                ef.write(json.dumps({'variant': job[0], 'date': job[1], 'hour': job[2], **info},
                                    ensure_ascii=False) + '\n')
                ef.flush()
            if i % 500 == 0 or i == len(jobs):
                el = time.time() - t0
                rate = (counts['ok'] + counts['error']) / el if el else 0
                rest = (len(jobs) - i) / rate / 60 if rate else 0
                print(f'{i}/{len(jobs)} ok={counts["ok"]} cache={counts["cached"]} '
                      f'erros={counts["error"]} {el / 60:.1f} min (faltam ~{rest:.0f} min)', flush=True)
    print(json.dumps({'variant': args.variant, 'start': args.start, 'end': args.end,
                      'jobs': len(jobs), **counts, 'minutes': round((time.time() - t0) / 60, 1)}))
    if counts['error']:
        sys.exit(1)


if __name__ == '__main__':
    main()
