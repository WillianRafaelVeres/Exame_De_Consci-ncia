"""Etapa 2 (prova de conceito): extrai os blocos latim/português de uma hora
gerada pelo Divinum Officium.

Cada linha (<TR>) da tabela principal tem duas células: latim e português.
Saída: JSON com a lista de pares {"la": ..., "pt": ...} em texto puro.

Uso: python -I extract_pairs.py <arquivo.html> [<saida.json>]
"""
import html
import json
import re
import sys
from html.parser import HTMLParser


class TableText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0          # profundidade de tabelas
        self.main_found = False
        self.rows = []
        self.cell = None
        self.skip = 0           # dentro de <DIV ALIGN=right> (navegação Top/Next)
        self.div_stack = []

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or '') for k, v in attrs}
        if tag == 'table':
            self.depth += 1
            if self.depth == 1 and 'contrastbg' in a.get('class', ''):
                self.main_found = True
        if not self.main_found or self.depth != 1:
            return
        if tag == 'tr':
            self.rows.append([])
        elif tag == 'td':
            self.cell = []
        elif tag == 'div':
            is_nav = a.get('align', '').lower() == 'right'
            self.div_stack.append(is_nav)
            if is_nav:
                self.skip += 1
        elif tag in ('br', 'p') and self.cell is not None:
            self.cell.append('\n')

    def handle_endtag(self, tag):
        if tag == 'table':
            if self.depth == 1 and self.main_found:
                self.main_found = False
            self.depth -= 1
            return
        if self.depth != 1 or not self.main_found:
            return
        if tag == 'div' and self.div_stack:
            if self.div_stack.pop():
                self.skip -= 1
        elif tag == 'td' and self.cell is not None and self.rows:
            text = ''.join(self.cell)
            text = re.sub(r'[ \t ]+', ' ', text)
            text = re.sub(r' *\n *', '\n', text)
            text = re.sub(r'\n{2,}', '\n', text).strip()
            self.rows[-1].append(text)
            self.cell = None

    def handle_data(self, data):
        if self.cell is not None and self.skip == 0:
            self.cell.append(data)


def extract(path):
    raw = open(path, encoding='utf-8', errors='replace').read()
    p = TableText()
    p.feed(raw)
    pairs = []
    for row in p.rows:
        if len(row) >= 2:
            pairs.append({'la': row[0], 'pt': row[1]})
        elif len(row) == 1:
            pairs.append({'la': row[0], 'pt': ''})
    return pairs


if __name__ == '__main__':
    pairs = extract(sys.argv[1])
    out = json.dumps(pairs, ensure_ascii=False, indent=1)
    if len(sys.argv) > 2:
        open(sys.argv[2], 'w', encoding='utf-8').write(out)
    else:
        print(out)
