"""Lê as tabelas dos Ordos em PDF de extraordinaryform.org (usados só para conferência, Etapa 4).

Os PDFs são gerados pelo PDF::API2 com texto simples (strings literais em blocos BT…ET),
então basta descomprimir cada página e ler as posições. Cada dia tem uma linha com
dia da semana, nome, classe, cor, Glória, Credo, prefácio e comemoração; a data (MM/DD/AA)
fica 10 pontos abaixo da linha.

Os PDFs ficam em build/breviario/external/ordo/ (fora do git) e não vão para o app.
"""
import collections
import re
import zlib

_STREAM = re.compile(rb'stream\r?\n(.*?)endstream', re.S)
_BT = re.compile(rb'BT(.*?)ET', re.S)
_TM = re.compile(rb'1 0 0 1 ([\d.]+) ([\d.]+) Tm')
_STR = re.compile(rb'\(((?:\\.|[^\\)])*)\)', re.S)
_DATE = re.compile(r'^(\d\d)/(\d\d)/(\d\d)$')
_ESC = {ord('n'): 10, ord('r'): 13, ord('t'): 9, ord('('): 40, ord(')'): 41, 0x5c: 0x5c}


def _literal(b):
    out, i = bytearray(), 0
    while i < len(b):
        c = b[i]
        if c == 0x5c and i + 1 < len(b):
            n = b[i + 1]
            if n in _ESC:
                out.append(_ESC[n])
                i += 2
                continue
            if 48 <= n <= 55:
                j, s = i + 1, b''
                while j < len(b) and len(s) < 3 and 48 <= b[j] <= 55:
                    s += bytes([b[j]])
                    j += 1
                out.append(int(s, 8))
                i = j
                continue
            out.append(n)
            i += 2
            continue
        out.append(c)
        i += 1
    return out.decode('cp1252', 'replace')


def pages(path):
    data = open(path, 'rb').read()
    for raw in _STREAM.findall(data):
        text = zlib.decompress(raw)
        items = []
        for bt in _BT.findall(text):
            m = _TM.search(bt)
            if m:
                items.append((float(m[2]), float(m[1]), ''.join(_literal(s) for s in _STR.findall(bt))))
        yield items


def _column(x):
    for limit, name in ((60, 'day'), (320, 'name'), (360, 'class'), (395, 'color'), (430, 'gloria'),
                        (480, 'credo'), (515, 'preface')):
        if x < limit:
            return name
    return 'comm'


def rows(path):
    """{data ISO: {'name', 'class', 'color', 'comm', …}} — uma linha por data."""
    out = {}
    for items in pages(path):
        for dy, _, ds in items:
            m = _DATE.match(ds.strip())
            if not m:
                continue
            iso = f'20{m[3]}-{m[1]}-{m[2]}'
            cols = collections.defaultdict(str)
            for y, x, s in sorted((it for it in items if dy + 5 < it[0] <= dy + 12), key=lambda a: a[1]):
                cols[_column(x)] += s
            out[iso] = {k: v.strip() for k, v in cols.items()}
    return out
