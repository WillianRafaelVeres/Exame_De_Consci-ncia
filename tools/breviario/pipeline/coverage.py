"""Etapa 5 — relatório de cobertura e de correspondência do português.

Lê o banco (Etapas 3 e 4) e gera:

  build/breviario/coverage/por_hora.csv        cobertura de cada (data, hora), 2025–2045
  docs/breviario/cobertura/resumo.md           resumo (geral, por hora, por tempo, por mês)
  docs/breviario/cobertura/lacunas.csv         o que falta traduzir, por arquivo e seção do DO
  docs/breviario/cobertura/suspeitas.csv       português que pode não corresponder ao latim

"Cobertura" = linhas portuguesas com status t (traduzido, não revisado) ou n (neutro), sobre o total.
Pendente = l (latim), m (misto) ou e (inglês). Ver docs/breviario/formato-do-banco.md.

As suspeitas NÃO são erros confirmados: são uma fila para a revisão humana da Etapa 7.

Uso: python -I coverage.py
"""
import csv
import datetime as dt
import json
import re
import sqlite3
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import config  # noqa: E402
import nomes_pt  # noqa: E402
import provenance  # noqa: E402

OUT_BUILD = config.BUILD / 'coverage'
OUT_DOCS = config.ROOT / 'docs' / 'breviario' / 'cobertura'
HOURS_PT = ['Matinas', 'Laudes', 'Prima', 'Terça', 'Sexta', 'Noa', 'Vésperas', 'Completas']
SEASON_PT = {'adventus': 'Advento', 'nativitatis': 'Natal', 'epiphaniae': 'Epifania',
             'post_epiphaniam': 'Depois da Epifania', 'septuagesimae': 'Septuagésima',
             'quadragesimae': 'Quaresma', 'passionis': 'Paixão', 'paschale': 'Tempo Pascal',
             'post_pentecosten': 'Depois de Pentecostes'}
PENDING = set('lme')
_WORD = re.compile(r'[^\W\d_]+')
_MARTYR_DATE = re.compile(r'(Luna|Lua) .*(Anno Dómini|Ano do Senhor) \d{4}')


def nwords(s):
    return len(_WORD.findall(s))


def fold(s):
    s = unicodedata.normalize('NFD', s.lower())
    return ''.join(c for c in s if not unicodedata.combining(c))


def latin_like(w):
    """Aproxima a grafia latina da portuguesa para comparar nomes próprios."""
    w = fold(w).replace('j', 'i').replace('y', 'i').replace('ch', 'c').replace('ph', 'f').replace('th', 't')
    return w.replace('æ', 'e').replace('œ', 'e').replace('ae', 'e')


class Data:
    def __init__(self, conn):
        c = conn
        self.lines = {i: (k, json.loads(r)) for i, k, r in c.execute('SELECT id, kind, runs FROM line')}
        self.blocks = {i: (la, pt, st) for i, la, pt, st in c.execute('SELECT id, la, pt, pt_status FROM block')}
        self.hours = {i: [int(x) for x in b.split(',')] for i, b in c.execute('SELECT id, blocks FROM hour')}
        self.office = list(c.execute('SELECT date, hour, hour_id FROM office ORDER BY date, hour'))
        self.season = dict(c.execute('SELECT date, season FROM day'))
        self.day_office = dict(c.execute('SELECT date, office FROM day'))
        self.day_title_pt = dict(c.execute('SELECT d.date, n.pt FROM day d JOIN name n ON n.id = d.title'))
        self.nw = {i: nwords(''.join(t for _, t in r)) for i, (k, r) in self.lines.items()}

    def text(self, lid):
        return ''.join(t for _, t in self.lines[lid][1])

    def ids(self, s):
        return [int(x) for x in s.split(',')] if s else []


# ---------------------------------------------------------------- cobertura

def hour_stats(data):
    """Por hora distinta: linhas e palavras portuguesas, pendentes, e linhas pendentes."""
    out = {}
    for hid, bids in data.hours.items():
        lines = words = plines = pwords = 0
        pend = set()
        for b in bids:
            _, pt, st = data.blocks[b]
            for lid, s in zip(data.ids(pt), st):
                w = data.nw[lid]
                lines += 1
                words += w
                if s in PENDING:
                    plines += 1
                    pwords += w
                    pend.add(lid)
        out[hid] = (lines, words, plines, pwords, pend)
    return out


def write_por_hora(data, hs):
    OUT_BUILD.mkdir(parents=True, exist_ok=True)
    with open(OUT_BUILD / 'por_hora.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['data', 'hora', 'linhas_pt', 'linhas_pendentes', 'palavras_pt', 'palavras_pendentes',
                    'cobertura_palavras_%'])
        for date, h, hid in data.office:
            lines, words, pl, pw, _ = hs[hid]
            w.writerow([date, HOURS_PT[h], lines, pl, words, pw, f'{100 * (1 - pw / words):.1f}' if words else ''])


def aggregate(data, hs, key):
    agg = defaultdict(lambda: [0, 0, 0, 0, 0])   # horas, horas completas, palavras, pendentes, linhas pend.
    for date, h, hid in data.office:
        lines, words, pl, pw, _ = hs[hid]
        a = agg[key(date, h)]
        a[0] += 1
        a[1] += pl == 0
        a[2] += words
        a[3] += pw
        a[4] += pl
    return agg


# ---------------------------------------------------------------- lacunas

def gaps(data, hs, la_index, pt_sections):
    """Lacunas por arquivo e seção do DO.

    Cada linha pendente é atribuída a UMA seção: a seção do bloco em que aparece (localizada pela
    linha latina mais longa do bloco), se a contiver; senão, a seção mais curta que a contém.
    Frases curtas e comuns ("Amen.", "Deo grátias.") ficam assim na seção certa de cada bloco.
    """
    sec_len = {s[:2]: len(s[2]) for s in la_index.sections}
    loc_cache = {}

    def locate(lid):
        if lid not in loc_cache:
            loc_cache[lid] = la_index.locate(provenance.line_text(data.lines[lid][1]))
        return loc_cache[lid]

    def unlocated(lid):
        kind, runs = data.lines[lid]
        txt = data.text(lid)
        if _MARTYR_DATE.search(txt):
            return ('(motor)', 'data do Martirológio')
        if kind in ('title', 'heading', 'rubric'):
            return ('(motor)', 'título ou rubrica do motor')
        return ('(não localizado)', 'texto não encontrado nos arquivos do DO')

    pend_status = defaultdict(set)
    block_secs = {}          # bloco -> {linha pendente: seção}
    for b, (la, pt, st) in data.blocks.items():
        pend = [(lid, s) for lid, s in zip(data.ids(pt), st) if s in PENDING]
        if not pend:
            continue
        rich = max(data.ids(la), key=lambda l: data.nw[l]) if la else None
        bsrc = set(locate(rich)) if rich else set()
        chosen = {}
        for lid, s in pend:
            pend_status[lid].add(s)
            cands = locate(lid)
            inter = [c for c in cands if c in bsrc]
            if inter:
                chosen[lid] = min(inter, key=lambda c: sec_len.get(c, 0))
            elif cands:
                chosen[lid] = min(cands, key=lambda c: sec_len.get(c, 0))
            else:
                chosen[lid] = unlocated(lid)
        block_secs[b] = chosen
    by_sec = defaultdict(set)
    for chosen in block_secs.values():
        for lid, sec in chosen.items():
            by_sec[sec].add(lid)
    hour_secs = {hid: {sec for b in data.hours[hid] for sec in block_secs.get(b, {}).values()} for hid in data.hours}
    uses, first, which = Counter(), {}, defaultdict(set)
    for date, h, hid in data.office:
        for sec in hour_secs[hid]:
            uses[sec] += 1
            first.setdefault(sec, date)
            which[sec].add(HOURS_PT[h])
    rows = []
    for sec, lids in by_sec.items():
        words = sum(data.nw[l] for l in lids)
        pt_state = ('não se aplica' if sec[0].startswith('(') else
                    'seção existe em português, mas com latim' if sec in pt_sections else
                    'seção não existe em português')
        sample = data.text(max(lids, key=lambda l: data.nw[l]))
        rows.append([sec[0], sec[1], len(lids), words, uses[sec], first.get(sec, ''),
                     ' '.join(h for h in HOURS_PT if h in which[sec]), pt_state,
                     ''.join(sorted({c for l in lids for c in pend_status[l]})), sample[:160]])
    rows.sort(key=lambda r: (-r[4] * max(r[3], 1), r[0], r[1]))
    attributed = sum(1 for lid in pend_status if any(
        not ch[lid][0].startswith('(') for ch in block_secs.values() if lid in ch))
    return rows, len(pend_status), attributed


# ---------------------------------------------------------------- correspondência

GENERIC = set(fold(w) for w in (
    'santo santa santos santas sao bispo bispos confessor confessores doutor doutores igreja virgem virgens '
    'martir martires papa papas abade apostolo apostolos evangelista viuva presbitero companheiros companheiras '
    'beata beato bem aventurada maria nossa senhora senhor deus jesus cristo espirito rei rainha imperador '
    'duque irmaos filhos sete quatro doze quarenta primeiro eremita penitente arcanjo sumos pontifices '
    'protomartir veneravel romana grande magno outros vigilia natividade nascimento degolacao '
    # lugares (aparecem nos nomes de santos, mas também nos textos bíblicos)
    'jerusalem alexandria antioquia lisboa padua roma '
    # formas latinas que aparecem em títulos portugueses não traduzidos
    'episcopi episc confessoris conf ecclesiae ecclesiæ doctoris martyris mart martyrum papae papæ abbatis '
    'virginis virg viduae apostoli apostolorum evangelistae summorum pontificum ducis regis').split())
_CAP = re.compile(r'\b[A-ZÁÉÍÓÚÂÊÔÃÕÇÆŒ][a-záéíóúâêôãõçàæœǽ]{3,}')


def skeleton(w):
    """Três primeiras consoantes (grafia aproximada): 'agostinho' e 'augustini' -> 'gst'."""
    w = re.sub(r'[aeiouhwy]', '', latin_like(w))
    return re.sub(r'(.)\1+', r'\1', w)[:3]


def latin_stem(w):
    """Tira a terminação latina para comparar formas do mesmo nome ('cruce' e 'crucis' -> 'cruc')."""
    for end in ('orum', 'arum', 'ibus', 'ium', 'ii', 'is', 'ae', 'us', 'um', 'em', 'am', 'es', 'i', 'e', 'o', 'a'):
        if w.endswith(end) and len(w) - len(end) >= 3:
            return w[:-len(end)]
    return w


def capitalized(text, common):
    return {w for w in _CAP.findall(text) if fold(w) not in common and fold(w) not in GENERIC}


def common_capitalized(data, statuses):
    """Palavras com maiúscula muito frequentes (Senhor, Deus, Igreja…): não são nomes de santos."""
    cnt = Counter()
    for lid, s in statuses.items():
        for w in set(_CAP.findall(data.text(lid))):
            cnt[fold(w)] += 1
    return {w for w, n in cnt.items() if n > 150}


def correspondence(data, la_index):
    """Sinais de que o português de um bloco pode não ser a tradução do latim ao lado.

    Nomes: a tabela de nomes (nomes_pt.SANTOS) dá os pares latim -> português dos santos do
    calendário (ex.: "Chrysóstomi" -> "Crisóstomo"). Marca os blocos em que o nome de um santo
    aparece no português sem o nome latino correspondente (nem parecido) ao lado.
    O Martirológio fica de fora (cita dezenas de santos por dia).
    """
    ref = re.compile(r'\b\d+:\d+[a-z]?\b')
    block_first = {}
    for date, h, hid in data.office:
        for b in data.hours[hid]:
            block_first.setdefault(b, (date, h))
    pt_status, la_ids = {}, set()
    for la, pt, st in data.blocks.values():
        la_ids.update(data.ids(la))
        for lid, s in zip(data.ids(pt), st):
            pt_status[lid] = s
    common_pt = common_capitalized(data, {l: s for l, s in pt_status.items() if s == 't'})
    common_la = common_capitalized(data, {l: 'la' for l in la_ids})
    blocks = []
    for b, (la, pt, st) in data.blocks.items():
        if 't' not in st or b not in block_first:
            continue
        la_txt = ' '.join(data.text(l) for l in data.ids(la))
        if 'Martyrologium' in la_txt:
            continue
        pt_txt = ' '.join(data.text(l) for l, s in zip(data.ids(pt), st) if s == 't')
        blocks.append((b, la, st, la_txt, pt_txt,
                       {fold(w) for w in capitalized(pt_txt, common_pt)},
                       {latin_like(w) for w in _WORD.findall(la_txt)}))
    partners = defaultdict(set)
    # pares vindos da tabela de nomes (latim -> pt-BR), para nomes raros
    for la_key, pt_val in nomes_pt.SANTOS.items():
        if not la_key.startswith(('S. ', 'Ss. ', 'SS. ')):
            continue
        lc = [latin_like(w) for w in _CAP.findall(la_key) if fold(w) not in GENERIC]
        pc = [fold(w) for w in _CAP.findall(pt_val) if fold(w) not in GENERIC]
        if len(lc) == len(pc):
            for a, b in zip(lc, pc):
                partners[b].add(a)
    found = defaultdict(lambda: {'n': 0, 'first': None})
    for b, la, st, la_txt, pt_txt, pn, ln in blocks:
        rich = data.lines[max(data.ids(la), key=lambda l: data.nw[l])][1] if la else [['', la_txt]]
        srcs = la_index.locate(provenance.line_text(rich))
        src = srcs[0] if srcs else ('?', '?')
        signals = []
        # nomes de santos: só em textos próprios dos santos ou do Comum
        if src[0].startswith(('Sancti/', 'Commune/')):
            for p in sorted(pn):
                if not partners[p]:
                    continue
                stems = {latin_stem(x) for x in partners[p]}
                if any(x.startswith(st_) for x in ln for st_ in stems):
                    continue
                if True:
                    signals.append(('nome_sem_correspondente',
                                    f'"{p}" no português; no latim não aparece {"/".join(sorted(partners[p])[:3])}'))
        rl, rp = set(ref.findall(la_txt)), set(ref.findall(pt_txt))
        if rl and rp and rl != rp:
            signals.append(('referencias_diferentes', f'latim {sorted(rl)[:4]} x português {sorted(rp)[:4]}'))
        lw, pw = nwords(la_txt), nwords(pt_txt)
        if set(st) <= {'t', 'n'} and lw >= 40:
            r = pw / lw
            if r < 0.6 or r > 2.2:
                signals.append(('tamanho_desproporcional', f'{pw} palavras em português para {lw} em latim'))
        for kind, why in signals:
            e = found[(kind, src, why)]
            e['n'] += 1
            if e['first'] is None:
                e['first'] = (block_first[b], ''.join(t for _, t in rich)[:120], pt_txt[:160])
    return found


def file_level(data):
    """Arquivos portugueses de santos (do dia ou comemorados) cujo nome não confere com o santo."""
    import kalendarium
    base = provenance.BASE
    eng = kalendarium.load_engine(range(int(config.DEFAULT_START[:4]), int(config.DEFAULT_END[:4]) + 1))
    first = {}
    for (date, _), r in sorted(eng.items()):
        for f in [r['winner']] + r['commemoentries']:
            if f.startswith('Sancti/'):
                first.setdefault(f.removesuffix('.txt'), date)
    tr = nomes_pt.Translator()
    out = []
    for office, date in sorted(first.items()):
        p, lp = base / 'Portugues' / (office + '.txt'), base / 'Latin' / (office + '.txt')
        if not p.exists() or not lp.exists():
            continue
        def sections(path):
            sec, cur = {}, None
            for raw in path.read_text(encoding='utf-8', errors='replace').splitlines():
                m = re.match(r'^\[(.+)\]\s*$', raw)
                if m:
                    cur = m[1]
                    sec[cur] = []
                elif cur and raw.strip():
                    sec[cur].append(raw.strip())
            return sec
        ps, ls = sections(p), sections(lp)
        la_title = (ls.get('Officium') or [''])[0]
        mine = tr.title(la_title) or ''
        ref = mine + ' ' + la_title + ' ' + ' '.join(ls.get('Name') or [])
        pref = {latin_like(w)[:4] for w in _WORD.findall(ref)} | {latin_like(w)[1:5] for w in _WORD.findall(ref)}
        for field in ('Name', 'Officium'):
            if not ps.get(field):
                continue
            val = ps[field][0]
            odd = [w for w in _WORD.findall(val) if fold(w) not in GENERIC and len(w) >= 3 and w[0].isupper()
                   and latin_like(w)[:4] not in pref and latin_like(w)[1:5] not in pref]
            if odd:
                out.append([office, field, val, mine or la_title, date, ', '.join(odd)])
    return out


# ---------------------------------------------------------------- relatório

def num(n):
    return f'{n:,}'.replace(',', '.')


def pct(a, b):
    return f'{100 * a / b:.1f}%'.replace('.', ',') if b else '—'


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    conn = sqlite3.connect(f'file:{config.BUILD / "breviario.db"}?mode=ro', uri=True)
    data = Data(conn)
    print('índices do DO…', flush=True)
    la_index = provenance.Index('Latin')
    pt_index = provenance.Index('Portugues')
    pt_sections = {s[:2] for s in pt_index.sections}
    hs = hour_stats(data)
    write_por_hora(data, hs)
    OUT_DOCS.mkdir(parents=True, exist_ok=True)

    print('lacunas…', flush=True)
    gap_rows, n_pend, n_attr = gaps(data, hs, la_index, pt_sections)
    with open(OUT_DOCS / 'lacunas.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['arquivo_do', 'secao', 'linhas_pendentes', 'palavras_pendentes', 'horas_que_usam_2025_2045',
                    'primeiro_uso', 'em_quais_horas', 'situacao_no_portugues', 'status', 'exemplo'])
        w.writerows(gap_rows)

    print('correspondência…', flush=True)
    corr = correspondence(data, la_index)
    fl = file_level(data)
    with open(OUT_DOCS / 'suspeitas.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['tipo', 'arquivo_do', 'secao', 'detalhe', 'blocos', 'exemplo_data', 'exemplo_hora',
                    'latim', 'portugues'])
        for (kind, (fa, se), why), e in sorted(corr.items(), key=lambda kv: (kv[0][0], -kv[1]['n'])):
            (d, h), la_s, pt_s = e['first']
            w.writerow([kind, fa, se, why, e['n'], d, HOURS_PT[h], la_s, pt_s])
        for office, field, val, mine, d, odd in fl:
            w.writerow(['arquivo_de_outro_santo', 'Portugues/' + office + '.txt', field,
                        f'"{val}" x santo do dia "{mine}" (nomes: {odd})', '', d, '', '', val])

    # ---- resumo
    tot = aggregate(data, hs, lambda d, h: 'total')['total']
    by_hour = aggregate(data, hs, lambda d, h: h)
    by_season = aggregate(data, hs, lambda d, h: data.season[d])
    by_month = aggregate(data, hs, lambda d, h: int(d[5:7]))
    next12 = aggregate(data, hs, lambda d, h: '12m' if '2026-11-16' <= d < '2027-11-16' else None)['12m']
    kinds = Counter(k for (k, _, _), e in corr.items())
    blocks_kinds = Counter()
    for (k, _, _), e in corr.items():
        blocks_kinds[k] += e['n']
    lines = []
    L = lines.append
    L('# Cobertura do português — resumo gerado')
    L('')
    L(f'> Gerado por `tools/breviario/pipeline/coverage.py` em {dt.date.today().isoformat()}, a partir de '
      '`build/breviario/breviario.db` (DO `' + config.DO_COMMIT[:7] + '`, rubricas de 1960, 2025–2045).')
    L('> Cobertura conta palavras: traduzido (não revisado) ou neutro, sobre o total da coluna portuguesa.')
    L('')
    L('## Geral')
    L('')
    L('| | |')
    L('|---|---|')
    L(f'| Horas (data × hora) | {num(tot[0])} |')
    L(f'| Horas sem nenhuma linha pendente | {num(tot[1])} ({pct(tot[1], tot[0])}) |')
    L(f'| Palavras rezadas no período | {num(tot[2])} |')
    L(f'| Palavras pendentes (latim na coluna portuguesa) | {num(tot[3])} ({pct(tot[3], tot[2])}) |')
    L(f'| Próximos 12 meses (16/11/2026 a 15/11/2027): horas completas | {pct(next12[1], next12[0])} |')
    L(f'| Próximos 12 meses: palavras pendentes | {pct(next12[3], next12[2])} |')
    L(f'| Linhas pendentes distintas | {num(n_pend)} ({num(n_attr)} com arquivo e seção do DO identificados) |')
    L(f'| Seções do DO com lacuna (lacunas.csv) | {num(len(gap_rows))} |')
    L('')
    L('## Por hora')
    L('')
    L('| Hora | Horas completas | Palavras pendentes |')
    L('|---|---|---|')
    for h in range(8):
        a = by_hour[h]
        L(f'| {HOURS_PT[h]} | {pct(a[1], a[0])} | {pct(a[3], a[2])} |')
    L('')
    L('## Por tempo litúrgico')
    L('')
    L('| Tempo | Horas completas | Palavras pendentes |')
    L('|---|---|---|')
    for s, name in SEASON_PT.items():
        a = by_season[s]
        L(f'| {name} | {pct(a[1], a[0])} | {pct(a[3], a[2])} |')
    L('')
    L('## Por mês (todos os anos)')
    L('')
    L('| Mês | Horas completas | Palavras pendentes |')
    L('|---|---|---|')
    months = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
    for m in range(1, 13):
        a = by_month[m]
        L(f'| {months[m - 1]} | {pct(a[1], a[0])} | {pct(a[3], a[2])} |')
    L('')
    L('## Maiores lacunas (por uso × tamanho)')
    L('')
    L('| Arquivo do DO | Seção | Palavras | Horas que usam | Situação no português |')
    L('|---|---|---|---|---|')
    for r in gap_rows[:30]:
        L(f'| `{r[0]}` | {r[1]} | {r[3]} | {r[4]} | {r[7]} |')
    L('')
    L('Lista completa: `lacunas.csv` (uma linha por arquivo e seção do DO).')
    L('')
    L('## Suspeitas de português que não corresponde ao latim')
    L('')
    L('| Tipo | Ocorrências distintas | Blocos |')
    L('|---|---|---|')
    for k in sorted(kinds):
        L(f'| {k} | {kinds[k]} | {blocks_kinds[k]} |')
    L(f'| arquivo_de_outro_santo | {len(fl)} | — |')
    L('')
    L('Lista completa: `suspeitas.csv`. São candidatos para a revisão humana, não erros confirmados.')
    (OUT_DOCS / 'resumo.md').write_text('\n'.join(lines) + '\n', encoding='utf-8')

    print(json.dumps({'horas': tot[0], 'horas_completas_%': round(100 * tot[1] / tot[0], 1),
                      'palavras_pendentes_%': round(100 * tot[3] / tot[2], 2),
                      'linhas_pendentes': n_pend, 'com_origem': n_attr, 'secoes_com_lacuna': len(gap_rows),
                      'suspeitas': dict(kinds), 'arquivos_de_outro_santo': len(fl)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
