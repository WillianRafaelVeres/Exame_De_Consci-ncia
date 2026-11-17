"""Etapa 4 — calendário: o que se celebra em cada dia, como o motor do DO decidiu.

1. Roda tools/breviario/pipeline/do_calendar.pl (cópia dentro de vendor/) para cada ano e
   guarda, para Laudes e Vésperas de cada dia: arquivo vencedor, classe, cor e semana.
2. Junta com o banco da Etapa 3: o título exibido (cabeçalho) e as comemorações que de fato
   aparecem no texto de Laudes e de Vésperas ("Commemoratio …").
3. Confere que o título do motor é igual ao cabeçalho do banco em todos os dias.
4. Grava a tabela `day` no banco (formato em docs/breviario/formato-do-banco.md).

Uso: python -I kalendarium.py [--start AAAA-MM-DD] [--end AAAA-MM-DD] [--db caminho] [--workers N]
"""
import argparse
import datetime as dt
import gzip
import json
import os
import re
import shutil
import sqlite3
import subprocess
import sys
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import config  # noqa: E402
from generate import _perl_path  # noqa: E402
import nomes_pt  # noqa: E402

DRIVER_SRC = HERE / 'do_calendar.pl'
DRIVER_DST = config.ENGINE_DIR / 'custodia_calendar.pl'
CAL_CACHE = config.CACHE / 'calendar'

# Cor da fonte que o DO usa (DivinumOfficium::Main::liturgical_color) -> cor litúrgica.
# O DO escreve em preto o que é branco (fundo claro) e usa azul para as festas de Nossa Senhora.
COLOR_MAP = {
    'black': 'white', 'blue': 'white', 'red': 'red', 'green': 'green',
    'purple': 'violet', 'deeppink': 'rose', 'grey': 'black',
}
_CLASS = re.compile(r'\b(I{1,3}|IV)\.\s*classis', re.I)
_ROMAN = {'I': 1, 'II': 2, 'III': 3, 'IV': 4}


def _year_job(year):
    out = CAL_CACHE / f'{year}.jsonl.gz'
    if out.exists():
        return year, 'cache'
    env = dict(os.environ, REQUEST_METHOD='GET', PERL5LIB=_perl_path(config.PERL5LIB),
               QUERY_STRING='version=' + config.DO_VERSION.replace(' ', '%20'))
    p = subprocess.run(['perl', DRIVER_DST.name, f'01-01-{year}', f'12-31-{year}'],
                       cwd=config.ENGINE_DIR, env=env, capture_output=True, timeout=3600)
    if p.returncode != 0 or p.stderr.strip():
        raise RuntimeError(f'{year}: {p.stderr.decode("utf-8", "replace")[:500]}')
    tmp = out.with_suffix('.tmp')
    with gzip.open(tmp, 'wb') as f:
        f.write(p.stdout)
    os.replace(tmp, out)
    return year, 'ok'


def generate(years, workers):
    CAL_CACHE.mkdir(parents=True, exist_ok=True)
    stamp = CAL_CACHE / 'DO_COMMIT'
    if stamp.exists() and stamp.read_text().strip() != config.ENGINE_ID:
        sys.exit(f'{CAL_CACHE} foi gerado com outra versão do motor (commit ou patches); apague a pasta e gere de novo')
    stamp.write_text(config.ENGINE_ID)
    shutil.copyfile(DRIVER_SRC, DRIVER_DST)
    with Pool(workers) as pool:
        for year, st in pool.imap_unordered(_year_job, years):
            print(f'calendário {year}: {st}', flush=True)


def load_engine(years):
    """{(data, 'Laudes'|'Vespera'): registro do motor}"""
    rec = {}
    for y in years:
        with gzip.open(CAL_CACHE / f'{y}.jsonl.gz', 'rt', encoding='utf-8') as f:
            for line in f:
                r = json.loads(line)
                rec[(r['date'], r['hour'])] = r
    return rec


def class_of(rank_la):
    m = _CLASS.search(rank_la)
    return _ROMAN[m.group(1).upper()] if m else None


def _txt(runs):
    return ''.join(t for _, t in runs)


class Db:
    """Leitura do banco da Etapa 3: cabeçalhos e comemorações presentes no texto."""

    def __init__(self, conn):
        self.c = conn
        self.headers = {i: json.loads(d) for i, d in conn.execute('SELECT id, data FROM header')}
        self.hours = dict(conn.execute('SELECT id, blocks FROM hour'))
        self.block_la = dict(conn.execute('SELECT id, la FROM block'))
        self.lines = {i: json.loads(r) for i, r in conn.execute('SELECT id, runs FROM line')}
        self.office = {(d, h): (hid, hd) for d, h, hid, hd in
                       conn.execute('SELECT date, hour, hour_id, header_id FROM office WHERE hour IN (1, 6)')}
        self._com_cache = {}

    def title(self, date, hidx):
        hd = self.headers[self.office[(date, hidx)][1]]
        t = _txt(hd['title'])
        name, _, rank = t.partition(' ~ ')
        return name.strip(), rank.strip(), hd

    def commemorations(self, date, hidx):
        hid = self.office[(date, hidx)][0]
        if hid not in self._com_cache:
            out = []
            for b in self.hours[hid].split(','):
                ids = self.block_la[int(b)]
                for lid in (ids.split(',') if ids else []):
                    t = _txt(self.lines[int(lid)]).strip()
                    if t.startswith('Commemoratio '):
                        name = t[len('Commemoratio '):].strip()
                        if name not in out:
                            out.append(name)
            self._com_cache[hid] = out
        return self._com_cache[hid]


def _vespers_kind(eng_v, eng_l):
    if eng_v['vespera'] == '1':
        return 'first'      # Primeiras Vésperas do ofício seguinte
    if eng_v['winner'] != eng_l['winner']:
        return 'other'      # Vésperas de outro ofício (ex.: do dia, quando o seguinte não tem I Vésperas)
    return 'second'


def build_days(conn, start, end):
    d0, d1 = dt.date.fromisoformat(start), dt.date.fromisoformat(end)
    years = range(d0.year, d1.year + 1)
    eng = load_engine(years)
    db = Db(conn)
    names = nomes_pt.Translator()
    days, problems = [], []
    d = d0
    while d <= d1:
        iso = d.isoformat()
        el, ev = eng[(iso, 'Laudes')], eng[(iso, 'Vespera')]
        lt, lr, _ = db.title(iso, 1)
        vt, vr, vhd = db.title(iso, 6)
        el_t, _, el_r = el['headline'].partition(' ~ ')
        ev_t, _, ev_r = ev['headline'].partition(' ~ ')
        if (el_t.strip(), el_r.strip()) != (lt, lr):
            problems.append((iso, 'Laudes', f'motor «{el["headline"]}» x banco «{lt} ~ {lr}»'))
        if (ev_t.strip(), ev_r.strip()) != (vt, vr):
            problems.append((iso, 'Vespera', f'motor «{ev["headline"]}» x banco «{vt} ~ {vr}»'))
        cls = class_of(lr)
        if cls is None:
            problems.append((iso, 'Laudes', f'classe não reconhecida: «{lr}»'))
        color = COLOR_MAP.get(el['color'])
        if color is None:
            problems.append((iso, 'Laudes', f'cor desconhecida: {el["color"]}'))
        lcom = db.commemorations(iso, 1)
        vcom = db.commemorations(iso, 6)
        notes = [_txt(c) for c in vhd['commemorations'] if _txt(c).startswith('Vespera')]
        days.append({
            'date': iso,
            'week': el['dayname'][0],
            'office': el['winner'].removesuffix('.txt'),
            'title_la': lt,
            'title_pt': names.title(lt),
            'rank_la': lr,
            'class': cls,
            'color': color,
            'commemorations': [{'la': x, 'pt': names.title(x)} for x in lcom],
            'vespers': {
                'kind': _vespers_kind(ev, el),
                'office': ev['winner'].removesuffix('.txt'),
                'title_la': vt,
                'title_pt': names.title(vt),
                'rank_la': vr,
                'color': COLOR_MAP.get(ev['color'], 'white'),
                'commemorations': [{'la': x, 'pt': names.title(x)} for x in vcom],
                'note_la': ' '.join(notes),
            },
        })
        d += dt.timedelta(days=1)
    return days, problems, names


SCHEMA = '''
CREATE TABLE name (
  id INTEGER PRIMARY KEY,
  la TEXT NOT NULL,
  pt TEXT
);
CREATE TABLE day (
  date TEXT PRIMARY KEY,
  week TEXT NOT NULL,
  season TEXT NOT NULL,
  office TEXT NOT NULL,
  title INTEGER NOT NULL,
  rank_la TEXT NOT NULL,
  class INTEGER NOT NULL,
  color TEXT NOT NULL,
  commemorations TEXT NOT NULL,
  vespers_kind TEXT NOT NULL,
  vespers_office TEXT NOT NULL,
  vespers_title INTEGER NOT NULL,
  vespers_rank_la TEXT NOT NULL,
  vespers_color TEXT NOT NULL,
  vespers_commemorations TEXT NOT NULL,
  vespers_note_la TEXT NOT NULL
) WITHOUT ROWID;
'''


def write_day_table(conn, days):
    """Grava as tabelas name e day. Cada título (latim + português) é guardado uma vez em name."""
    import seasons
    names = {}

    def nid(la, pt):
        if la not in names:
            names[la] = (len(names) + 1, pt)
        return names[la][0]

    def ids(coms):
        return ','.join(str(nid(c['la'], c['pt'])) for c in coms)

    rows = []
    for x in days:
        v = x['vespers']
        rows.append((x['date'], x['week'], seasons.season(dt.date.fromisoformat(x['date'])), x['office'],
                     nid(x['title_la'], x['title_pt']), x['rank_la'], x['class'], x['color'],
                     ids(x['commemorations']), v['kind'], v['office'], nid(v['title_la'], v['title_pt']),
                     v['rank_la'], v['color'], ids(v['commemorations']), v['note_la']))
    conn.execute('DROP TABLE IF EXISTS day')
    conn.execute('DROP TABLE IF EXISTS name')
    conn.executescript(SCHEMA)
    conn.executemany('INSERT INTO name VALUES (?,?,?)', [(i, la, pt) for la, (i, pt) in names.items()])
    conn.executemany('INSERT INTO day VALUES (' + ','.join('?' * 16) + ')', rows)
    conn.execute("INSERT OR REPLACE INTO meta VALUES ('schema_version', ?)", (str(config.SCHEMA_VERSION),))
    conn.commit()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--start', default=config.DEFAULT_START)
    ap.add_argument('--end', default=config.DEFAULT_END)
    ap.add_argument('--db', default=str(config.BUILD / 'breviario.db'))
    ap.add_argument('--workers', type=int, default=max(1, (os.cpu_count() or 2) - 4))
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    years = list(range(int(args.start[:4]), int(args.end[:4]) + 1))
    generate(years, args.workers)
    conn = sqlite3.connect(args.db)
    days, problems, names = build_days(conn, args.start, args.end)
    for p in problems[:30]:
        print('PROBLEMA', *p)
    if problems:
        sys.exit(f'{len(problems)} problemas; a tabela day não foi gravada')
    write_day_table(conn, days)
    conn.execute('VACUUM')
    conn.close()
    print(json.dumps({'days': len(days), 'problems': 0, 'names': names.stats()}, ensure_ascii=False))


if __name__ == '__main__':
    main()
