"""Etapa 5 — de onde vem cada linha: arquivo e seção do Divinum Officium.

O motor monta as horas juntando trechos dos arquivos de dados (web/www/horas/<idioma>/…), cada um
dividido em seções "[Nome]". Aqui indexamos o texto de todas as seções e, para cada linha do
banco, procuramos as seções que contêm a mesma sequência de palavras.

A comparação ignora acentos, maiúsculas, pontuação, a grafia j/i e marcações dos arquivos
(rótulos "v." "R.br.", referências "(14a)", "{:H-…:}", HTML). Linhas que o próprio motor escreve
(títulos como "Nocturnus I", datas do Martirológio) não estão em nenhum arquivo e ficam sem origem.

Uso como módulo: idx = Index('Latin'); idx.locate(texto) -> [(arquivo, seção), …]
"""
import re
import unicodedata
from collections import defaultdict

import config

BASE = config.VENDOR / 'divinum-officium' / 'web' / 'www' / 'horas'
N = 4  # palavras por sequência no índice
_SEC = re.compile(r'^\[(.+)\]\s*$')
_NOISE = re.compile(r'\{[^}]*\}|<[^>]*>|\(\d+[a-z]?\)')
_FILE_LABEL = re.compile(r'^(?:v\.|r\.|V\.|R\.|R\.br\.|Ant\.)\s*')
_LINE_LABEL = re.compile(r'^(℣\.|℟\.|V\.|R\.|Ant\.|R\.br\.|[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-zçãõáéíóúâêô]{2,12}\.)$')


def words(s):
    s = unicodedata.normalize('NFD', s.lower().replace('j', 'i'))
    s = ''.join(c for c in s if not unicodedata.combining(c)).replace('æ', 'ae').replace('œ', 'oe')
    return re.findall(r'[a-z]+', _NOISE.sub(' ', s))


def line_text(runs):
    """Texto da linha do banco sem o rótulo inicial (℣., ℟., Ant., "Benedictio.")."""
    if len(runs) > 1 and _LINE_LABEL.match(runs[0][1].strip()):
        runs = runs[1:]
    return ''.join(t for _, t in runs)


class Index:
    DIRS = ('Tempora', 'Sancti', 'Commune', 'Psalterium', 'Martyrologium')

    def __init__(self, lang):
        self.lang = lang
        self.sections = []                 # (arquivo, seção, ' texto normalizado ')
        self.grams = defaultdict(set)      # sequência de N palavras -> ids de seção
        self.by_word = defaultdict(set)    # palavra -> ids de seção (para linhas curtas)
        root = BASE / lang
        for d in self.DIRS:
            for p in sorted((root / d).rglob('*.txt')):
                self._add_file(p.relative_to(root).as_posix(), p.read_text(encoding='utf-8', errors='replace'))

    def _add_file(self, rel, text):
        cur, buf = '', []
        for raw in text.splitlines():
            m = _SEC.match(raw)
            if m:
                self._add_section(rel, cur, buf)
                cur, buf = m[1], []
            else:
                buf.append(raw)
        self._add_section(rel, cur, buf)

    def _add_section(self, rel, sec, lines):
        w = []
        for raw in lines:
            if not raw.strip() or raw.startswith(('@', '$', '&', '(')):
                continue
            raw = _FILE_LABEL.sub('', re.sub(r';;.*$', '', raw))
            w += words(raw)
        if not w:
            return
        sid = len(self.sections)
        self.sections.append((rel, sec, ' ' + ' '.join(w) + ' '))
        for i in range(len(w) - N + 1):
            self.grams[' '.join(w[i:i + N])].add(sid)
        for x in set(w):
            self.by_word[x].add(sid)

    def _find(self, ws):
        if not ws:
            return set()
        if len(ws) >= N:
            cand = None
            for i in range(len(ws) - N + 1):
                s = self.grams.get(' '.join(ws[i:i + N]))
                if not s:
                    return set()
                cand = s if cand is None else cand & s
                if not cand:
                    return set()
        else:
            sets = [self.by_word.get(x, set()) for x in ws]
            cand = min(sets, key=len) if sets else set()
            for s in sets:
                cand = cand & s
        key = ' ' + ' '.join(ws) + ' '
        return {sid for sid in cand if key in self.sections[sid][2]}

    def locate(self, text):
        """[(arquivo, seção)] das seções que contêm o texto (vazio se não achar)."""
        found = self._find(words(text))
        if not found and '(' in text:
            found = self._find(words(re.sub(r'\([^)]*\)', ' ', text)))
        return sorted({self.sections[i][:2] for i in found})
