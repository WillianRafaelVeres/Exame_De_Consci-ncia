"""Etapa 6 — confere a estrutura de todas as horas com as Rubricas do Breviário de 1960.

Regras do Codex Rubricarum (AAS 52 [1960], citadas pelo número), conferidas em cada dia de 2025–2045:

  R1  Matinas com 9 lições só nas festas de I e II classe, no Tríduo, em 1º de janeiro e em
      Finados; nos demais dias (inclusive todos os domingos), 3 lições  ......... n. 161-163
  R2  Matinas com 3 salmos só nos domingos de Páscoa e de Pentecostes e nas suas oitavas;
      nos demais dias, 9 salmos  ...................................................... n. 162-163
  R3  Te Deum: em toda festa; nos domingos, menos os do Advento e da Septuagésima ao domingo de
      Ramos; nas férias e vigílias, só no tempo do Natal e no tempo pascal  ......... n. 165-171
  R4  Preces só no ofício do Tempo: Laudes e Vésperas de quarta e sexta do Advento, da Quaresma
      e da Paixão e das Têmporas de setembro; Laudes dos sábados das Têmporas, menos o
      de Pentecostes  ........................................................................ n. 260
  R5  Símbolo Atanasiano só em Prima da Santíssima Trindade  ................................ n. 203
  R6  Antífona final de Nossa Senhora em Completas, conforme o tempo (Alma Redemptoris, Ave
      Regina cælorum, Regina cæli, Salve Regina); nenhuma no Tríduo e em Finados .. Ordinarium
  R7  As horas não começam com Pater, Ave e Credo (abolidos em 1955)  ...... n. 141 e Ordinarium
  R8  Não há sufrágio dos santos (abolido)  ........................................................ —
  R9  Nenhuma lição de Matinas se repete na mesma hora  .......................................... —

Também grava docs/breviario/fidelidade/amostra-dias-dificeis.md: os dias difíceis escolhidos para
conferência (Tríduo, vigílias, Têmporas, Finados, transferências…), com o que o banco traz em cada um.

Uso: python -I check_rubrics.py   (grava build/breviario/rubrics_check.json; sai com 1 se houver diferença)
"""
import datetime as dt
import json
import re
import sqlite3
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import config  # noqa: E402
import seasons  # noqa: E402

D = dt.timedelta
NOT_FEAST = re.compile(r'^(Dominica|Feria|Sabbato|In Vigilia|Die |Diei|Sanctæ Mariæ Sabbato)')
MARIAN = [('Alma Redemptóris', 'Alma Redemptoris'), ('Ave, Regína cælórum', 'Ave Regina cælorum'),
          ('Regína cæli', 'Regina cæli'), ('Salve, Regína', 'Salve Regina')]

# Diferenças analisadas (data, regra) -> explicação. Ver docs/breviario/etapa-06-fidelidade.md.
KNOWN = {}


def is_feast(title):
    return not NOT_FEAST.match(title) or title.startswith('Dominica Sanctissimæ Trinitatis')


def load(conn):
    lines = {i: (k, ''.join(t for _, t in json.loads(r))) for i, k, r in conn.execute('SELECT id, kind, runs FROM line')}
    block_la = {i: [int(x) for x in la.split(',') if x] for i, la in conn.execute('SELECT id, la FROM block')}
    hours = {i: [int(x) for x in b.split(',')] for i, b in conn.execute('SELECT id, blocks FROM hour')}
    office = {(d, h): hid for d, h, hid in conn.execute('SELECT date, hour, hour_id FROM office')}
    days = {}
    q = ('SELECT d.date, d.office, n.la, d.class, d.season, d.vespers_office, v.la FROM day d '
         'JOIN name n ON n.id = d.title JOIN name v ON v.id = d.vespers_title')
    for date, off, title, cls, season, voff, vtitle in conn.execute(q):
        days[date] = {'office': off, 'title': title, 'class': cls, 'season': season,
                      'v_office': voff, 'v_title': vtitle}
    return lines, block_la, hours, office, days


class Hour:
    """Linhas latinas de uma hora, com ajudas para achar as marcas."""

    def __init__(self, lines, block_la, hour_blocks):
        self.blocks = [[lines[l] for l in block_la[b]] for b in hour_blocks]
        self.all = [x for b in self.blocks for x in b]

    def count_heading(self, rx):
        return sum(1 for k, t in self.all if k in ('heading', 'title') and re.match(rx, t))

    def has(self, rx, kinds=None):
        return any(re.match(rx, t) for k, t in self.all if kinds is None or k in kinds)

    def lessons_repeated(self):
        """True se o texto de alguma lição aparece duas vezes (mesmas três primeiras linhas)."""
        seen, cur, lessons = set(), None, []
        for k, t in self.all:
            if k == 'heading' and re.match(r'^Lectio \d+$', t):
                cur = []
                lessons.append(cur)
            elif cur is not None:
                if t.startswith('℣. Tu autem'):
                    cur = None
                elif k in ('initial', 'labeled', 'text') and len(t) > 40:
                    cur.append(t)
        for ls in lessons:
            key = tuple(ls[:3])
            if key and key in seen:
                return True
            seen.add(key)
        return False

    def psalms(self):
        n = [int(m[1]) for k, t in self.all if k == 'title' and (m := re.match(r'^Psalmus [\d()abc\-]+ \[(\d+)\]', t))]
        return max(n) if n else 0


def expected(date, day):
    d = dt.date.fromisoformat(date)
    y = d.year
    e = seasons.easter(y)
    title, cls, season = day['title'], day['class'], day['season']
    triduum = e - D(days=3) <= d <= e - D(days=1)
    all_souls = title.startswith('In Commemoratione Omnium Fidelium Defunctorum')
    feast = is_feast(title) and not all_souls
    octave_ep = e <= d <= e + D(days=6) or e + D(days=49) <= d <= e + D(days=55)
    lessons = 9 if (feast and cls in (1, 2)) or triduum or title.startswith('Die Octavæ Nativitatis') or all_souls else 3
    psalms = 3 if octave_ep else 9
    if triduum or (all_souls and day['v_office'] == day['office']):
        te_deum = False
    elif feast or title == 'Sanctæ Mariæ Sabbato':  # n. 168: o Sábado de N. Senhora segue as festas de III classe
        te_deum = True
    elif title.startswith('Dominica'):
        te_deum = not (season == 'adventus' or e - D(days=63) <= d <= e - D(days=7))
    else:
        te_deum = season in ('nativitatis', 'epiphaniae', 'paschale')
    sept_ember = re.search(r'Quattuor Temporum Septembris', title)
    de_tempore = day['office'].startswith('Tempora/') and not feast and not triduum

    def preces(weekday, office_title, office_file, lauds):
        if not office_file.startswith('Tempora/') or is_feast(office_title) or triduum:
            return False
        if re.search(r'Quattuor Temporum', office_title) and office_title.startswith('Sabbato'):
            return lauds and 'Pentecostes' not in office_title
        if weekday not in (2, 4):
            return False
        return season in ('adventus', 'quadragesimae', 'passionis') or bool(re.search(r'Quattuor Temporum Septembris', office_title))

    preces_lauds = de_tempore and preces(d.weekday(), title, day['office'], True)
    # Vésperas: as do próprio dia (se forem dele) seguem o dia; Primeiras Vésperas de outro ofício não têm preces
    preces_vesp = (day['v_office'] == day['office']) and preces(d.weekday(), day['v_title'], day['v_office'], False)
    athanasian = title.startswith('Dominica Sanctissimæ Trinitatis')
    adv = seasons.first_advent_sunday(y)
    if triduum or (all_souls and day['v_office'] == day['office']):
        # Finados tem Completas próprias, que terminam com "Requiéscant in pace" (Próprio, 2 de novembro),
        # a não ser que a tarde já seja das I Vésperas do domingo (2 de novembro num sábado)
        marian = None
    elif d >= adv - D(days=1) or d < dt.date(y, 2, 2):
        marian = 'Alma Redemptoris'
    elif d < e - D(days=3):
        marian = 'Ave Regina cælorum'
    elif d < e + D(days=55):
        marian = 'Regina cæli'
    else:
        marian = 'Salve Regina'
    return {'lessons': lessons, 'psalms': psalms, 'te_deum': te_deum, 'preces_lauds': preces_lauds,
            'preces_vesp': preces_vesp, 'athanasian': athanasian, 'marian': marian}


SAMPLE = [
    ('2026-11-29', '1º domingo do Advento'), ('2026-12-02', 'quarta-feira do Advento (preces)'),
    ('2026-12-08', 'Imaculada Conceição com comemoração do Advento'), ('2026-12-13', 'Gaudete (rósea)'),
    ('2026-12-16', 'quarta-feira das Têmporas do Advento'), ('2026-12-21', 'féria maior de 17 a 23/12'),
    ('2026-12-24', 'Vigília do Natal'), ('2026-12-25', 'Natal'), ('2026-12-26', 'S. Estêvão, na oitava'),
    ('2027-01-01', 'Oitava do Natal'), ('2027-01-10', 'Sagrada Família'), ('2030-01-12', 'sábado 12/01 (patch)'),
    ('2027-01-24', 'Septuagésima'), ('2027-02-10', 'Quarta-feira de Cinzas'),
    ('2027-02-20', 'sábado das Têmporas da Quaresma'), ('2027-02-22', 'Cátedra de S. Pedro na Quaresma'),
    ('2027-03-19', 'S. José na Quaresma'), ('2027-03-21', 'Domingo de Ramos'), ('2027-03-25', 'Quinta-feira Santa'),
    ('2027-03-26', 'Sexta-feira Santa'), ('2027-03-27', 'Sábado Santo'), ('2027-03-28', 'Páscoa'),
    ('2027-03-29', 'segunda na oitava da Páscoa'), ('2027-04-04', 'Pascoela'),
    ('2027-04-05', 'Anunciação transferida (patch)'), ('2027-05-06', 'Ascensão'),
    ('2027-05-15', 'Vigília de Pentecostes'), ('2027-05-16', 'Pentecostes'),
    ('2027-05-19', 'quarta das Têmporas de Pentecostes'), ('2027-05-23', 'Santíssima Trindade'),
    ('2027-05-27', 'Corpus Christi'), ('2027-06-04', 'Sagrado Coração'), ('2027-06-29', 'S. Pedro e S. Paulo'),
    ('2027-08-15', 'Assunção (domingo)'), ('2027-09-22', 'quarta das Têmporas de setembro'),
    ('2027-11-01', 'Todos os Santos'), ('2027-11-02', 'Finados'), ('2030-12-08', 'Imaculada num domingo do Advento'),
    ('2033-06-23', 'vigília de S. João omitida'), ('2035-04-02', 'Anunciação e S. José transferidos'),
]


def write_sample(lines, block_la, hours, office, days):
    yes = lambda b: 'sim' if b else 'não'  # noqa: E731
    out = ['# Amostra de dias difíceis — gerada', '',
           '> Gerada por `tools/breviario/pipeline/check_rubrics.py` a partir do banco. Todas as linhas abaixo',
           '> também passam nas regras R1–R9 (que valem para todos os dias de 2025–2045).', '',
           '| Data | Caso | Ofício (Laudes) | Classe | Lições | Salmos Mat. | Te Deum | Preces L/V | Comemorações em Laudes | Antífona final |',
           '|---|---|---|---|---|---|---|---|---|---|']
    for date, why in SAMPLE:
        if date not in days:
            continue
        day = days[date]
        H = [Hour(lines, block_la, hours[office[(date, h)]]) for h in range(8)]
        coms = [t[len('Commemoratio '):] for k, t in H[1].all if t.startswith('Commemoratio ')]
        marian = next((name for start, name in MARIAN
                       if any(t.startswith(start) or t.startswith('Ant. ' + start) for _, t in H[7].all)), '—')
        lessons = H[0].count_heading(r'^Lectio \d+$')
        te_deum = yes(H[0].has(r'^Te Deum$', ('title',)))
        preces = '/'.join(yes(H[h].has(r'^Preces Feriales \{habentur\}', ('heading',))) for h in (1, 6))
        out.append(f"| {date} | {why} | {day['title']} | {day['class']} | {lessons} | {H[0].psalms()} | "
                   f"{te_deum} | {preces} | {'; '.join(coms) or '—'} | {marian} |")
    dst = config.ROOT / 'docs' / 'breviario' / 'fidelidade'
    dst.mkdir(parents=True, exist_ok=True)
    (dst / 'amostra-dias-dificeis.md').write_text('\n'.join(out) + '\n', encoding='utf-8')


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    conn = sqlite3.connect(f'file:{config.BUILD / "breviario.db"}?mode=ro', uri=True)
    lines, block_la, hours, office, days = load(conn)
    diffs = defaultdict(list)
    checked = Counter()
    for date in sorted(days):
        day = days[date]
        exp = expected(date, day)
        H = [Hour(lines, block_la, hours[office[(date, h)]]) for h in range(8)]
        got = {
            'lessons': H[0].count_heading(r'^Lectio \d+$'),
            'psalms': H[0].psalms(),
            'te_deum': H[0].has(r'^Te Deum$', ('title',)),
            'preces_lauds': H[1].has(r'^Preces Feriales \{habentur\}', ('heading',)),
            'preces_vesp': H[6].has(r'^Preces Feriales \{habentur\}', ('heading',)),
            'athanasian': H[2].has(r'^Canticum Quicumque', ('title',)),
            'marian': next((name for start, name in MARIAN
                            if any(t.startswith(start) or t.startswith('Ant. ' + start) for _, t in H[7].all)), None),
        }
        for k in exp:
            checked[k] += 1
            if exp[k] != got[k]:
                diffs[k].append({'date': date, 'title': day['title'], 'class': day['class'],
                                 'expected': exp[k], 'got': got[k]})
        for h in range(8):
            inc = next((b for b in H[h].blocks if b and b[0][1].startswith('Incipit')), [])
            checked['R7_inicio'] += 1
            if any(t.startswith(('Pater noster', 'Ave María', 'Credo in Deum')) for _, t in inc):
                diffs['R7_inicio'].append({'date': date, 'hour': h})
            if h == 0:
                checked['R9_licao_repetida'] += 1
                if H[0].lessons_repeated():
                    diffs['R9_licao_repetida'].append({'date': date, 'title': day['title']})
            checked['R8_sufragio'] += 1
            if H[h].has(r'^Suffragium', ('heading', 'title')):
                diffs['R8_sufragio'].append({'date': date, 'hour': h})
    write_sample(lines, block_la, hours, office, days)
    unexplained = []
    for k, v in diffs.items():
        for x in v:
            x['explicacao'] = KNOWN.get((x['date'], k))
            if not x['explicacao']:
                unexplained.append((k, x))
    report = {'conferidos': dict(checked), 'diferencas': {k: v for k, v in diffs.items()},
              'nao_explicadas': len(unexplained)}
    (config.BUILD / 'rubrics_check.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    print(json.dumps({'conferidos': dict(checked), 'diferencas': {k: len(v) for k, v in diffs.items()}}, ensure_ascii=False))
    for k, x in unexplained[:60]:
        print('DIFERENÇA', k, x)
    print(f'{len(unexplained)} diferenças não explicadas')
    sys.exit(1 if unexplained else 0)


if __name__ == '__main__':
    main()
