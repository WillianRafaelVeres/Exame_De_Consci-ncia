"""Etapa 7 — converte o português do Divinum Officium para a ortografia do Brasil.

A tradução do DO usa a grafia de Portugal anterior ao Acordo de 1990 ("acção", "baptismo", "António",
"cousas", "há-de"), por decisão do tradutor. O Custódia usa a do Brasil (decisão de 16/11/2026).

A conversão é feita palavra por palavra, só com:
  - a lista revisada dados/ortografia-ptbr.tsv (consoantes mudas, "cousa", "connosco", "omnipotente"...);
  - regras gerais seguras: é/ó antes de m/n + vogal -> ê/ô ("António", "género", "prémio");
    -ámos -> -amos ("pecámos"); "há-de" -> "há de"; mês com minúscula depois de "de".
Nada de vocabulário ou de sintaxe é mudado: isso fica para a revisão humana.

Uso: python -I ortografia.py   -> relatório de todas as mudanças (docs/breviario/traducao/ortografia-alteracoes.csv)
"""
import csv
import json
import re
import sys
import unicodedata
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comum  # noqa: E402

ACCENT_EXCEPTIONS = {'frémiot', 'ménat'}   # nomes franceses
MONTHS = ('Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro',
          'Outubro', 'Novembro', 'Dezembro')
_WORD = re.compile(r'[^\W\d_]+')
_ACC = re.compile(r'([éóÉÓ])(?=[mn][aeiouáéíóúâêôãõ])')
_AMOS = re.compile(r'ámos$')
_HYPH_DE = re.compile(r'\b(h[áa]s?|hão|hei|heis|Hei|Há|Hão)-de\b')
_MONTH = re.compile(r'\b(de|a) (' + '|'.join(MONTHS) + r')\b')


def _load_map():
    m = {}
    for raw in comum.ORTOGRAFIA.read_text(encoding='utf-8').splitlines():
        if raw.strip() and not raw.startswith('#'):
            a, b = raw.split('\t')
            m[a.strip()] = b.strip()
    return m


MAP = _load_map()


def _case_like(src, dst):
    return dst[:1].upper() + dst[1:] if src[:1].isupper() else dst


def _word(w):
    lw = w.lower()
    if lw in MAP:
        return _case_like(w, MAP[lw])
    out = w
    if lw not in ACCENT_EXCEPTIONS:
        out = _ACC.sub(lambda m: {'é': 'ê', 'ó': 'ô', 'É': 'Ê', 'Ó': 'Ô'}[m.group(1)], out)
    out = _AMOS.sub('amos', out)
    return out


def convert(text):
    """(texto convertido, [(antes, depois)])."""
    text = unicodedata.normalize('NFC', text)
    changes = []

    def sub_word(m):
        w = m.group(0)
        n = _word(w)
        if n != w:
            changes.append((w, n))
        return n

    out = _WORD.sub(sub_word, text)

    def sub_h(m):
        changes.append((m.group(0), m.group(1) + ' de'))
        return m.group(1) + ' de'

    out = _HYPH_DE.sub(sub_h, out)

    def sub_m(m):
        changes.append((m.group(2), m.group(2).lower()))
        return f'{m.group(1)} {m.group(2).lower()}'

    out = _MONTH.sub(sub_m, out)
    return out, changes


def convert_runs(runs):
    out, ch = [], []
    for st, t in runs:
        n, c = convert(t)
        out.append([st, n])
        ch += c
    return out, ch


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    conn = comum.db_ro(comum.ENGINE_DB)
    lines = {i: json.loads(r) for i, r in conn.execute('SELECT id, runs FROM line')}
    tl = set()
    for pt, st in conn.execute('SELECT pt, pt_status FROM block'):
        for b, c in zip(pt.split(','), st):
            if c == 't':
                tl.add(int(b))
    cnt, ex = Counter(), {}
    n_lines = 0
    for b in tl:
        _, ch = convert_runs(lines[b])
        if ch:
            n_lines += 1
        for a, d in ch:
            cnt[(a, d)] += 1
            ex.setdefault((a, d), comum.plain(lines[b])[:120])
    out = comum.HERE.parents[2] / 'docs' / 'breviario' / 'traducao' / 'ortografia-alteracoes.csv'
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open('w', encoding='utf-8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['antes', 'depois', 'linhas', 'exemplo'])
        for (a, d), n in sorted(cnt.items(), key=lambda x: (-x[1], x[0])):
            w.writerow([a, d, n, ex[(a, d)]])
    print(json.dumps({'linhas_portuguesas': len(tl), 'linhas_alteradas': n_lines,
                      'palavras_distintas_alteradas': len(cnt), 'trocas': sum(cnt.values())}, ensure_ascii=False))


if __name__ == '__main__':
    main()
