"""Etapa 4 — confere o calendário de 2025–2045 por vários caminhos independentes.

  A. motor x banco: o título que o motor decide é o mesmo do cabeçalho de cada hora (Laudes e Vésperas)
  B. Páscoa: seasons.py (Meeus) x módulo TypeScript do app x motor do DO x tabela fixa
  C. tempos litúrgicos: seasons.py x módulo TypeScript, dia a dia
  D. festas móveis e solenidades, com as regras de transferência das Rubricas de 1960 (n. 15, 33, 96)
  E. regras gerais das Rubricas de 1960 (classes, comemorações, Sábado de Nossa Senhora)
  F. Missalemeum (calendário de 1962 independente, código aberto) — opcional
  G. Ordos de 1962 em PDF (extraordinaryform.org, 30/11/2025 a 27/11/2027) — opcional
  H. a tabela day gravada no banco é igual ao calendário calculado aqui

Diferenças já analisadas e explicadas ficam em KNOWN (com a regra que as justifica). Qualquer outra
diferença faz o programa sair com código 1. Grava o resultado em build/breviario/calendar_check.json.

Uso: python -I check_calendar.py [--start …] [--end …]
"""
import argparse
import datetime as dt
import json
import re
import sqlite3
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import config  # noqa: E402
import kalendarium  # noqa: E402
import seasons  # noqa: E402

D = dt.timedelta
EXTERNAL = config.BUILD / 'external'

# Páscoa de 2025 a 2045 (tabela publicada; conferência independente das fórmulas).
EASTER = {
    2025: '04-20', 2026: '04-05', 2027: '03-28', 2028: '04-16', 2029: '04-01', 2030: '04-21',
    2031: '04-13', 2032: '03-28', 2033: '04-17', 2034: '04-09', 2035: '03-25', 2036: '04-13',
    2037: '04-05', 2038: '04-25', 2039: '04-10', 2040: '04-01', 2041: '04-21', 2042: '04-06',
    2043: '03-29', 2044: '04-17', 2045: '04-09',
}

# Diferenças analisadas (data, fonte) -> explicação. Ver docs/breviario/etapa-04-calendario.md.
KNOWN = {
    ('2030-01-12', 'missalemeum'): 'provável erro do DO: sábado 12/01 deveria ser Sábado de N. Senhora (RG 78; RG 14)',
    ('2036-01-12', 'missalemeum'): 'provável erro do DO: sábado 12/01 deveria ser Sábado de N. Senhora (RG 78; RG 14)',
    ('2041-01-12', 'missalemeum'): 'provável erro do DO: sábado 12/01 deveria ser Sábado de N. Senhora (RG 78; RG 14)',
    ('2033-06-23', 'missalemeum'): 'DO correto: a vigília é omitida quando a festa é transferida (RG 33)',
    ('2044-06-23', 'missalemeum'): 'DO correto: a vigília é omitida quando a festa é transferida (RG 33)',
    ('2035-04-02', 'missalemeum'): 'DO correto: a Anunciação vai para a segunda depois da Pascoela (RG 96a)',
    ('2035-04-03', 'missalemeum'): 'DO correto: S. José vai para o dia livre seguinte (RG 96, 98)',
    ('2044-02-27', 'missalemeum'): 'DO correto: sábado com féria de IV classe é de N. Senhora (RG 78)',
    ('2026-12-12', 'ordo'): 'erro do Ordo: cor rósea no sábado e roxa no domingo Gaudete (trocadas)',
    ('2026-12-13', 'ordo'): 'erro do Ordo: cor rósea no sábado e roxa no domingo Gaudete (trocadas)',
    ('2027-04-05', 'regras'): 'provável erro do DO: festa de I classe transferida com comemoração comum (RG 111a)',
    ('2032-04-05', 'regras'): 'provável erro do DO: festa de I classe transferida com comemoração comum (RG 111a)',
    ('2038-05-03', 'regras'): 'provável erro do DO: festa de I classe transferida com comemoração comum (RG 111a)',
    ('2038-06-25', 'regras'): 'provável erro do DO: festa de I classe transferida com comemoração comum (RG 111a)',
    ('2027-08-09', 'ordo'): 'DO correto: a vigília de S. Lourenço (III classe) prevalece sobre S. Romano (RG 32); o Ordo traz a Missa de S. Romano',
}


def first_sunday_on_or_after(d):
    return d + D(days=(6 - d.weekday()) % 7)


def expected_feasts(year):
    """[(data, título latino esperado)] pelas regras das Rubricas de 1960."""
    e = seasons.easter(year)
    adv = seasons.first_advent_sunday(year)
    feb2 = dt.date(year, 2, 2)
    # RG 91 (n. 14 x 15): a Purificação (festa do Senhor de II classe) prevalece sobre o domingo de II classe
    pre_lent = [(e - D(days=63), 'Dominica in Septuagesima'), (e - D(days=56), 'Dominica in Sexagesima'),
                (e - D(days=49), 'Dominica in Quinquagesima')]
    out = [(d, 'In Purificatione Beatæ Mariæ Virginis' if d == feb2 else t) for d, t in pre_lent] + [
        (e - D(days=46), 'Feria IV Cinerum'),
        (e - D(days=14), 'Dominica I Passionis'),
        (e - D(days=7), 'Dominica II Passionis seu in Palmis'),
        (e - D(days=3), 'Feria Quinta in Cena Domini'),
        (e - D(days=2), 'Feria Sexta in Passione et Morte Domini'),
        (e - D(days=1), 'Sabbato Sancto'),
        (e, 'Dominica Resurrectionis'),
        (e + D(days=7), 'Dominica in Albis in Octava Paschæ'),
        (e + D(days=39), 'In Ascensione Domini'),
        (e + D(days=48), 'Sabbato in Vigilia Pentecostes'),
        (e + D(days=49), 'Dominica Pentecostes'),
        (e + D(days=56), 'Dominica Sanctissimæ Trinitatis'),
        (e + D(days=60), 'Festum Sanctissimi Corporis Christi'),
        (e + D(days=68), 'Sacratissimi Cordis Domini Nostri Jesu Christi'),
        (adv, 'Dominica I Adventus'),
        (dt.date(year, 12, 24), 'In Vigilia Nativitatis Domini'),
        (dt.date(year, 12, 25), 'In Nativitate Domini'),
        (dt.date(year, 1, 1), 'Die Octavæ Nativitatis Domini'),
        (dt.date(year, 1, 6), 'In Epiphania Domini'),
        (dt.date(year, 8, 15), 'In Assumptione Beatæ Mariæ Virginis'),
        (dt.date(year, 11, 1), 'Omnium Sanctorum'),
        # RG 15: a Imaculada Conceição prevalece até sobre o domingo do Advento
        (dt.date(year, 12, 8), 'In Conceptione Immaculata Beatæ Mariæ Virginis'),
    ]
    # Santíssimo Nome: domingo de 2 a 5 de janeiro, senão 2 de janeiro
    hn = first_sunday_on_or_after(dt.date(year, 1, 2))
    out.append((hn if hn.day <= 5 else dt.date(year, 1, 2), 'Sanctissimi Nominis Jesu'))
    # Sagrada Família: 1º domingo depois da Epifania (7 a 13 de janeiro)
    out.append((first_sunday_on_or_after(dt.date(year, 1, 7)), 'Sanctæ Familiæ Jesu Mariæ Joseph'))
    # Cristo Rei: último domingo de outubro
    out.append((first_sunday_on_or_after(dt.date(year, 10, 25)), 'Domini Nostri Jesu Christi Regis'))
    # Fiéis Defuntos: no domingo passa para segunda (RG 96b)
    nov2 = dt.date(year, 11, 2)
    out.append((nov2 + D(days=1) if nov2.weekday() == 6 else nov2, 'In Commemoratione Omnium Fidelium Defunctorum'))
    # Anunciação e S. José (RG 96, 96a, 98)
    holy_week = (e - D(days=7), e - D(days=1))
    easter_oct = (e, e + D(days=7))
    low_monday = e + D(days=8)

    def impeded(d):
        return holy_week[0] <= d <= easter_oct[1] or d.weekday() == 6

    taken = set()
    ann = dt.date(year, 3, 25)
    if holy_week[0] <= ann <= easter_oct[1]:
        ann = low_monday
    elif ann.weekday() == 6:
        ann += D(days=1)
    taken.add(ann)
    jos = dt.date(year, 3, 19)
    if impeded(jos):
        jos = low_monday if holy_week[0] <= jos <= easter_oct[1] else jos + D(days=1)
        while jos in taken:
            jos += D(days=1)
    out += [(ann, 'In Annuntiatione Beatæ Mariæ Virginis'), (jos, 'S. Joseph Sponsi B.M.V. Confessoris')]
    # S. João Batista e S. Pedro e S. Paulo: transferidos se coincidem com o Sagrado Coração ou Corpus Christi
    for d0, t in ((dt.date(year, 6, 24), 'In Nativitate S. Joannis Baptistæ'),
                  (dt.date(year, 6, 29), 'SS. Apostolorum Petri et Pauli')):
        d1 = d0
        while d1 in (e + D(days=60), e + D(days=68)):
            d1 += D(days=1)
        out.append((d1, t))
    return out


# RG 109: comemorações privilegiadas (domingo, dia de I classe, oitava do Natal, Têmporas de
# setembro, férias do Advento, da Quaresma e da Paixão)
PRIVILEGED = re.compile(r'Dominica|Adventus|Quadragesim|Passionis|Octavam Nativitatis|Quattuor Temporum|'
                        r'Cineres|Hebdomadæ Sanctæ')


def check_rules(days):
    """E. Regras gerais das Rubricas de 1960. Devolve lista de (data, problema)."""
    bad = []
    for x in days:
        d = dt.date.fromisoformat(x['date'])
        t, cls, com = x['title_la'], x['class'], x['commemorations']
        if d.weekday() == 6 and cls not in (1, 2):
            bad.append((x['date'], f'domingo com classe {cls}: {t}'))
        if t == 'Sanctæ Mariæ Sabbato' and d.weekday() != 5:
            bad.append((x['date'], 'Sábado de N. Senhora fora do sábado'))
        if re.match(r'(Feria|Sabbato) .*Adventus', t) and 'Quattuor' not in t:
            want = 2 if 17 <= d.day <= 23 and d.month == 12 else 3
            if cls != want:
                bad.append((x['date'], f'féria do Advento com classe {cls} (esperado {want})'))
        if 'Quattuor Temporum' in t and 'Pentecostes' not in t and cls != 2:
            bad.append((x['date'], f'Têmporas com classe {cls}'))
        if re.match(r'(Feria|Sabbato) .*(in Quadragesima|Passionis|post Cineres)', t) and cls != 3:
            bad.append((x['date'], f'féria da Quaresma com classe {cls}'))
        if re.match(r'(Die .* infra octavam (Paschæ|Pentecostes)|Sabbato in Albis)', t) and cls != 1:
            bad.append((x['date'], f'dia na oitava com classe {cls}'))
        # RG 110: a comemoração de S. Paulo no ofício de S. Pedro (e vice-versa) é inseparável e não conta
        counted = [c['la'] for c in com if not (c['la'] in ('S. Pauli Apostoli', 'S. Petri Apostoli')
                                                 and re.search(r'Petri|Pauli', t))]
        limit = 1 if cls in (1, 2) else 2  # RG 111
        if len(counted) > limit:
            bad.append((x['date'], f'{len(counted)} comemorações em Laudes num dia de classe {cls}'))
        if cls == 1:  # RG 111a: no dia de I classe só comemoração privilegiada (RG 109)
            for c in counted:
                if not PRIVILEGED.search(c):
                    bad.append((x['date'], f'comemoração não privilegiada em dia de I classe: {c}'))
    return bad


def ts_module(start, end):
    p = subprocess.run(['node', 'ts_seasons.mjs', start, end], cwd=HERE, capture_output=True, timeout=600)
    if p.returncode != 0:
        raise RuntimeError(p.stderr.decode('utf-8', 'replace')[:800])
    return json.loads(p.stdout)


_SUFFIX = re.compile(r'(?<=[\dU])(r|s|a|sec|sab|-quadp|m\d|c|t|b)$')


def _norm_do(office):
    """'Sancti/12-24s' -> ('sancti', '12-24'); 'Tempora/Pasc6-6r' -> ('tempora', 'Pasc6-6')."""
    kind, name = office.split('/', 1)
    return kind.lower(), _SUFFIX.sub('', name)


def _norm_mm(obs_id):
    """'sancti:12-25m1:1:w' -> ('sancti', '12-25'); 'commune:C10t:4:w' -> ('commune', 'C10')."""
    kind, name = obs_id.split(':')[:2]
    return kind, _SUFFIX.sub('', name)


def missalemeum(days):
    """F. Compara com o Missalemeum. Devolve (contagem, diferenças) ou None se não estiver disponível."""
    backend = EXTERNAL / 'missalemeum' / 'backend'
    if not backend.exists():
        return None
    sys.path.insert(0, str(HERE / 'shim'))
    sys.path.insert(0, str(backend))
    import logging
    logging.disable(logging.CRITICAL)
    from api.kalendar.factory import MissalFactory
    colors = {'w': 'white', 'r': 'red', 'g': 'green', 'v': 'violet', 'b': 'black', 'p': 'rose'}
    cals, cnt, diffs = {}, Counter(), []
    for x in days:
        d = dt.date.fromisoformat(x['date'])
        if d.year not in cals:
            cals[d.year] = MissalFactory().create(d.year, 'la')
        day = cals[d.year].get_day(d)
        cel = day.celebration[0]
        mk, mn = _norm_mm(cel.id)
        dk, dn = _norm_do(x['office'])
        # Féria de IV classe: o Missalemeum usa um id genérico (':feria:4:w')
        if mk == '' and x['class'] == 4 and not x['title_la'].startswith('Sanctæ Mariæ Sabbato'):
            cnt['igual (féria de IV classe)'] += 1
            continue
        same = (mk, mn) == (dk, dn)
        same = same or (dk == 'commune' and mn.startswith('C10') and dn.startswith('C10'))  # Sábado de N. Senhora
        same = same or (mk == 'commune' and mn.startswith('C10') and x['title_la'] == 'Sanctæ Mariæ Sabbato')
        same = same or (dn in ('Nat29', 'Nat30', 'Nat31') and mn == 'Nat1-1')  # dias na oitava do Natal
        same = same or (mn.startswith('093-') and dn.startswith('Pent'))  # semana das Têmporas de setembro
        same = same or (dn, mn) in (('08-09', '08-08'), ('11-03', '11-02'))  # S. J. M. Vianney; Fiéis Defuntos
        if not same:
            diffs.append({'date': x['date'], 'do': x['office'], 'do_title': x['title_la'],
                          'missalemeum': cel.id, 'missalemeum_title': cel.title})
            continue
        if cel.rank != x['class']:
            diffs.append({'date': x['date'], 'do': x['office'], 'problem': f'classe DO {x["class"]} x Missalemeum {cel.rank}'})
            continue
        mcol = colors.get(cel.colors[0], cel.colors[0])
        # Cores duplas do Missal (ex.: 'rv' no Domingo de Ramos = vermelho na procissão, roxo na Missa)
        if x['color'] not in [colors.get(c, c) for c in cel.colors]:
            diffs.append({'date': x['date'], 'do': x['office'], 'problem': f'cor DO {x["color"]} x Missalemeum {mcol}'})
            continue
        cnt['igual'] += 1
    return cnt, diffs


ORDO_COLOR = {'White': 'white', 'Gold': 'white', 'Violet': 'violet', 'Red': 'red', 'Green': 'green',
              'Rose': 'rose', 'Black': 'black'}


def ordo(days):
    """G. Compara classe e cor com os Ordos em PDF. Devolve (contagem, diferenças) ou None."""
    import ordo_pdf
    folder = EXTERNAL / 'ordo'
    pdfs = sorted(folder.glob('*.pdf')) if folder.exists() else []
    if not pdfs:
        return None
    rows = {}
    for p in pdfs:
        rows.update(ordo_pdf.rows(p))
    by_date = {x['date']: x for x in days}
    cnt, diffs = Counter(), []
    for d, r in sorted(rows.items()):
        x = by_date.get(d)
        if not x:
            continue
        ocls, ocol = r.get('class', ''), ORDO_COLOR.get(r.get('color', ''), r.get('color', ''))
        if str(x['class']) == ocls and x['color'] == ocol:
            cnt['igual'] += 1
        elif x['class'] == 4 and (ocls == '4' or r.get('name', '').startswith('Requiem')):
            # Dias de IV classe: o Ordo traz a Missa escolhida (de Requiem ou do santo comemorado);
            # o Ofício continua sendo o da féria ou do Sábado de N. Senhora.
            cnt['Missa à escolha em dia de IV classe'] += 1
        elif x['title_la'].startswith('Dominica II Passionis') and ocol == 'red':
            cnt['Domingo de Ramos: vermelho só na procissão'] += 1
        else:
            diffs.append({'date': d, 'do': f'{x["title_la"]} ~ classe {x["class"]}, {x["color"]}',
                          'ordo': f'{r.get("name")} ~ classe {ocls}, {r.get("color")}'})
    return cnt, diffs, len(rows)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--start', default=config.DEFAULT_START)
    ap.add_argument('--end', default=config.DEFAULT_END)
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    conn = sqlite3.connect(f'file:{config.BUILD / "breviario.db"}?mode=ro', uri=True)
    days, problems, _ = kalendarium.build_days(conn, args.start, args.end)
    by_date = {x['date']: x for x in days}
    years = sorted({int(x['date'][:4]) for x in days})
    report, unexplained = {}, []

    # A
    report['A_motor_x_banco'] = {'dias': len(days), 'problemas': problems}
    unexplained += [('A', *p) for p in problems]

    # B e C
    ts = ts_module(args.start, args.end)
    eng = kalendarium.load_engine(years)
    b = []
    for y in years:
        py = seasons.easter(y).isoformat()
        fixed = f'{y}-{EASTER[y]}'
        do = next(d for (d, h), r in eng.items() if h == 'Laudes' and d.startswith(str(y))
                  and r['headline'].startswith('Dominica Resurrectionis'))
        if len({py, fixed, do, ts['years'][str(y)]['easter']}) != 1:
            b.append((y, py, fixed, do, ts['years'][str(y)]['easter']))
    report['B_pascoa'] = {'anos': len(years), 'diferencas': b}
    unexplained += [('B', *x) for x in b]
    c = [(d, seasons.season(dt.date.fromisoformat(d)), s) for d, s in ts['seasons'].items()
         if seasons.season(dt.date.fromisoformat(d)) != s]
    report['C_tempos'] = {'dias': len(ts['seasons']), 'diferencas': c}
    unexplained += [('C', *x) for x in c]

    # D
    dd, n = [], 0
    for y in years:
        for d, t in expected_feasts(y):
            iso = d.isoformat()
            if iso not in by_date:
                continue
            n += 1
            if by_date[iso]['title_la'] != t:
                dd.append((iso, t, by_date[iso]['title_la']))
    report['D_festas'] = {'conferidas': n, 'diferencas': dd}
    unexplained += [('D', *x) for x in dd]

    # E
    e = [{'date': d, 'problema': msg, 'explicacao': KNOWN.get((d, 'regras'))} for d, msg in check_rules(days)]
    report['E_regras'] = {'dias': len(days), 'problemas': e}
    unexplained += [('E', x) for x in e if not x['explicacao']]

    # F
    mm = missalemeum(days)
    if mm:
        cnt, diffs = mm
        report['F_missalemeum'] = {'contagem': dict(cnt), 'diferencas': diffs}
        for x in diffs:
            why = KNOWN.get((x['date'], 'missalemeum'))
            x['explicacao'] = why
            if not why:
                unexplained.append(('F', x))
    else:
        report['F_missalemeum'] = 'não disponível'

    # G
    o = ordo(days)
    if o:
        cnt, diffs, total = o
        report['G_ordo'] = {'dias_no_ordo': total, 'contagem': dict(cnt), 'diferencas': diffs}
        for x in diffs:
            why = KNOWN.get((x['date'], 'ordo'))
            x['explicacao'] = why
            if not why:
                unexplained.append(('G', x))
    else:
        report['G_ordo'] = 'não disponível'

    # H
    h = []
    q = conn.execute('SELECT d.date, n.la, n.pt, d.class, d.color, d.vespers_kind, v.la FROM day d '
                     'JOIN name n ON n.id = d.title JOIN name v ON v.id = d.vespers_title')
    stored = {r[0]: r[1:] for r in q}
    for x in days:
        want = (x['title_la'], x['title_pt'], x['class'], x['color'], x['vespers']['kind'], x['vespers']['title_la'])
        if stored.get(x['date']) != want:
            h.append((x['date'], stored.get(x['date']), want))
    report['H_tabela_day'] = {'dias': len(stored), 'diferencas': h}
    unexplained += [('H', *x) for x in h]

    report['nao_explicadas'] = unexplained
    out = config.BUILD / 'calendar_check.json'
    out.write_text(json.dumps(report, ensure_ascii=False, indent=1, default=str), encoding='utf-8')
    summary = {k: (v if isinstance(v, str) else {kk: (len(vv) if isinstance(vv, list) else vv)
                                                  for kk, vv in v.items()})
               for k, v in report.items() if k != 'nao_explicadas'}
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    for u in unexplained[:40]:
        print('NÃO EXPLICADA', u)
    print(f'{len(unexplained)} diferenças não explicadas; detalhes em {out}')
    sys.exit(1 if unexplained else 0)


if __name__ == '__main__':
    main()
