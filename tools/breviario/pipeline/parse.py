"""Converte o HTML de uma hora gerada pelo Divinum Officium numa estrutura sem perdas.

Estrutura de saída (dict):
  {
    "header": {"title": [runs], "commemorations": [[runs], ...]},
    "blocks": [ {"la": [line, ...], "pt": [line, ...]}, ... ]
  }
  line = {"kind": str, "runs": [[style, text], ...]}

Cada <TR> da tabela principal é um bloco (Início, Salmos, Capítulo, Hino, Oração...).
Cada célula é dividida em linhas pelos <br/>. Cada linha é uma lista de "runs": trechos
de texto com o mesmo estilo. O estilo é uma combinação de marcas separadas por ponto:
  red      cor vermelha (rubricas, rótulos)
  black    texto preto dentro de rubrica vermelha (span class='nigra')
  b, i     negrito, itálico
  z+2 z+1 z-1 z1   tamanhos de fonte do DO (+2 inicial grande, +1 título, -1 nota, 1 número/rubrica pequena)
  cross    sinal da cruz (✠) destacado
  link:<Hora>  referência a outra hora (ex.: "Laudes")
Um run com estilo vazio é texto normal.
"""
import re
from html.parser import HTMLParser

_WS = re.compile(r'[ \t\r\n ]+')


def _style_of(stack):
    marks = []
    for m in stack:
        for x in m:
            if x not in marks:
                marks.append(x)
    order = {'red': 0, 'black': 1, 'b': 2, 'i': 3}
    marks.sort(key=lambda x: (order.get(x, 9), x))
    # "black" anula o vermelho herdado
    if 'black' in marks and 'red' in marks:
        marks.remove('red')
    return '.'.join(marks)


class _Cell:
    def __init__(self):
        self.lines = [[]]

    def add(self, style, text):
        if not text:
            return
        cur = self.lines[-1]
        if cur and cur[-1][0] == style:
            cur[-1][1] += text
        else:
            cur.append([style, text])

    def newline(self):
        self.lines.append([])

    def finish(self):
        out = []
        for runs in self.lines:
            runs = [[s, _WS.sub(' ', t)] for s, t in runs]
            # remove espaços nas pontas da linha
            while runs and not runs[0][1].strip():
                runs.pop(0)
            while runs and not runs[-1][1].strip():
                runs.pop()
            if runs:
                runs[0][1] = runs[0][1].lstrip()
                runs[-1][1] = runs[-1][1].rstrip()
                merged = []
                for s, t in runs:
                    if merged and merged[-1][0] == s:
                        merged[-1][1] += t
                    elif t:
                        merged.append([s, t])
                out.append({'kind': classify(merged), 'runs': merged})
        return out


class _Parser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.table_depth = 0
        self.in_main = False
        self.main_done = False
        self.blocks = []
        self.cell = None
        self.cells = None
        self.stack = []        # pilha de (tag, marcas)
        self.skip = 0          # dentro da navegação "Top / Next"
        self.div_nav = []
        # cabeçalho (antes da tabela principal)
        self.header_p = 0
        self.header_cell = None
        self.header_done = False

    # --- estilos -------------------------------------------------------
    def _marks_for(self, tag, a):
        if tag == 'font':
            m = []
            color = a.get('color', '').strip('"\'').lower()
            if color == 'red':
                m.append('red')
            elif color:
                m.append('color-' + color)
            size = a.get('size', '').strip('"\'')
            if size:
                m.append('z' + size)
            return m
        if tag == 'b':
            return ['b']
        if tag == 'i':
            return ['i']
        if tag == 'span':
            if a.get('class') == 'nigra':
                return ['black']
            if 'font-size:1.25em' in a.get('style', '').replace(' ', ''):
                return ['cross']
            style = a.get('style', '').replace(' ', '').lower()
            if 'color:maroon' in style:
                return ['color-maroon']
            return []
        if tag == 'a':
            m = re.search(r"hset\('([A-Za-z]+)'", a.get('onclick', ''))
            return ['link:' + m.group(1)] if m else []
        return []

    def _target(self):
        if self.cell is not None and self.skip == 0:
            return self.cell
        if self.header_cell is not None:
            return self.header_cell
        return None

    def handle_starttag(self, tag, attrs):
        a = {k.lower(): (v or '') for k, v in attrs}
        if tag == 'table':
            self.table_depth += 1
            if self.table_depth == 1 and not self.main_done and 'contrastbg' in a.get('class', ''):
                self.in_main = True
            return
        if not self.in_main and not self.main_done and not self.header_done:
            # cabeçalho: primeiro <P ALIGN=CENTER> do corpo
            if tag == 'p' and self.header_p == 0 and a.get('align', '').upper() == 'CENTER':
                self.header_p = 1
                self.header_cell = _Cell()
                return
            if self.header_cell is not None:
                if tag == 'br':
                    self.header_cell.newline()
                    return
                self.stack.append((tag, self._marks_for(tag, a)))
            return
        if not self.in_main or self.table_depth != 1:
            return
        if tag == 'tr':
            self.cells = []
            self.blocks.append(self.cells)
        elif tag == 'td':
            self.cell = _Cell()
            self.stack = []
        elif tag == 'div':
            nav = a.get('align', '').lower() == 'right'
            self.div_nav.append(nav)
            if nav:
                self.skip += 1
        elif tag == 'br':
            if self.cell is not None and self.skip == 0:
                self.cell.newline()
        elif tag in ('font', 'b', 'i', 'span', 'a'):
            self.stack.append((tag, self._marks_for(tag, a)))

    def handle_endtag(self, tag):
        if tag == 'table':
            if self.table_depth == 1 and self.in_main:
                self.in_main = False
                self.main_done = True
            self.table_depth -= 1
            return
        if self.header_cell is not None and not self.header_done:
            if tag == 'p':
                self.header_done = True
                self._header_lines = self.header_cell.finish()
                self.header_cell = None
                self.stack = []
                return
            self._pop(tag)
            return
        if not self.in_main or self.table_depth != 1:
            return
        if tag == 'div' and self.div_nav:
            if self.div_nav.pop():
                self.skip -= 1
        elif tag == 'td' and self.cell is not None:
            self.cells.append(self.cell.finish())
            self.cell = None
            self.stack = []
        elif tag in ('font', 'b', 'i', 'span', 'a'):
            self._pop(tag)

    def _pop(self, tag):
        for k in range(len(self.stack) - 1, -1, -1):
            if self.stack[k][0] == tag:
                del self.stack[k]
                return

    def handle_data(self, data):
        t = self._target()
        if t is not None:
            t.add(_style_of([m for _, m in self.stack]), data)


# --- classificação das linhas ----------------------------------------------

_VERSE_NUM = re.compile(r'^\d+:\d+[a-z]?$')
_LABELS = {
    '℣.': 'versicle', '℟.': 'response', 'V.': 'versicle', 'R.': 'response',
    'Ant.': 'antiphon', 'Ant': 'antiphon', 'Antífona': 'antiphon',
}


def classify(runs):
    """Tipo da linha, para a interface do app. Não altera o texto."""
    if not runs:
        return 'empty'
    s0, t0 = runs[0]
    marks0 = set(s0.split('.')) if s0 else set()
    # letra capitular: uma única letra grande seguida do resto da palavra
    if ('z+2' in marks0 or 'z+1' in marks0) and len(t0.strip()) == 1 and len(runs) > 1:
        return 'initial'
    if 'z+1' in marks0:
        return 'heading'
    if 'z+2' in marks0:
        return 'initial'
    if 'z1' in marks0 and 'red' in marks0 and _VERSE_NUM.match(t0.strip()):
        return 'verse'
    if 'red' in marks0 and t0.strip() in _LABELS:
        return _LABELS[t0.strip()]
    if all(('red' in s.split('.') or 'black' in s.split('.') or 'z-1' in s.split('.') or not t.strip())
           for s, t in runs):
        if 'z1' in marks0 or 'black' in marks0:
            return 'rubric'       # rubrica pequena (instrução)
        return 'title'            # título em vermelho (ex.: "Psalmus 92", "Commemoratio ...")
    if 'red' in marks0:
        return 'labeled'          # começa com rótulo vermelho seguido de texto
    return 'text'


def parse_hour(html_text):
    p = _Parser()
    p.feed(html_text)
    p.close()
    header_lines = getattr(p, '_header_lines', [])
    header = {
        'title': header_lines[0]['runs'] if header_lines else [],
        'commemorations': [l['runs'] for l in header_lines[1:]],
    }
    blocks = []
    for cells in p.blocks:
        if not cells:
            continue
        la = cells[0]
        pt = cells[1] if len(cells) > 1 else []
        blocks.append({'la': la, 'pt': pt})
    if not blocks:
        raise ValueError('nenhum bloco encontrado na hora')
    return {'header': header, 'blocks': blocks}


def plain(line):
    return ''.join(t for _, t in line['runs'])
