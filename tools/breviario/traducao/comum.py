"""Etapa 7 — funções comuns da camada de tradução do Custódia.

O banco do motor (build/breviario/breviario.db, Etapa 3) é a imagem fiel do Divinum Officium e é
conferido contra o motor por verify.py. A tradução do Custódia NÃO altera esse banco: aplicar.py
gera um segundo banco (breviario-app.db) com:
  - o português do DO convertido para a ortografia do Brasil (ortografia.py);
  - as lacunas preenchidas pelos rascunhos de tradução (dados/rascunhos/*.jsonl);
  - as correções e aprovações da revisão humana (dados/revisao.jsonl).

Unidade de tradução: o CORPO de uma linha da coluna portuguesa (o texto sem o rótulo vermelho
inicial: número do verso, ℣., ℟., Ant.). A chave é esse corpo normalizado (NFC, j -> i, espaços).
Como, numa lacuna, a coluna portuguesa traz o próprio latim, a chave de uma lacuna é o texto latino.
"""
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'pipeline'))
import config  # noqa: E402

DADOS = HERE / 'dados'
RASCUNHOS = DADOS / 'rascunhos'
REVISAO = DADOS / 'revisao.jsonl'
RETRADUZIR = DADOS / 'retraduzir.tsv'
ORTOGRAFIA = DADOS / 'ortografia-ptbr.tsv'
TRAB = config.BUILD / 'traducao'
ENGINE_DB = config.BUILD / 'breviario.db'
APP_DB = config.BUILD / 'breviario-app.db'

PENDING = set('lme')
_WS = re.compile(r'\s+')

# Rótulos latinos que aparecem antes do corpo de linhas pendentes. Os sinais (℣. ℟. Ant. números)
# ficam iguais; estes são traduzidos.
LABELS_PT = {
    'Benedictio.': 'Bênção.',
    '(Fit reverentia)': '(Faz-se reverência)',
    '℟.br.': '℟.br.',
}


def key(text):
    """Chave de uma linha: NFC, j -> i, espaços simples."""
    s = unicodedata.normalize('NFC', text).replace('j', 'i').replace('J', 'I')
    return _WS.sub(' ', s).strip()


def kid(k):
    """Identificador curto e estável de uma chave (para a revisão e os lotes)."""
    return hashlib.sha1(k.encode('utf-8')).hexdigest()[:12]


def split(kind, runs):
    """(rótulo, corpo, inicial?) de uma linha. O rótulo é um run ou None."""
    if kind == 'initial' and runs:
        return None, ''.join(t for _, t in runs), True
    if len(runs) > 1 and 'red' in runs[0][0].split('.') and len(runs[0][1].strip()) <= 25:
        return runs[0], ''.join(t for _, t in runs[1:]).strip(), False
    return None, ''.join(t for _, t in runs).strip(), False


def _cross(runs):
    """Separa o sinal da cruz (✠) num run próprio, como o motor faz."""
    out = []
    for st, t in runs:
        parts = t.split('✠')
        for j, p in enumerate(parts):
            if j:
                out.append(['cross', '✠'])
            if p:
                out.append([st, p])
    return out


def rebuild(kind, runs, body):
    """Runs de uma linha com o corpo trocado, mantendo rótulo, letra capitular e estilos."""
    label, _, initial = split(kind, runs)
    if initial:
        st0 = runs[0][0]
        st1 = runs[1][0] if len(runs) > 1 else ''
        return [[st0, body[:1]]] + _cross([[st1, body[1:]]])
    if label is not None:
        lab = [label[0], LABELS_PT.get(label[1].strip(), label[1])]
        st = runs[1][0] if len(runs) > 1 else ''
        return [lab] + _cross([[st, ' ' + body]])
    return _cross([[runs[0][0] if runs else '', body]])


def plain(runs):
    return ''.join(t for _, t in runs)


def dumps(x):
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))


def load_jsonl(path):
    out = []
    if path.exists():
        for raw in path.read_text(encoding='utf-8').splitlines():
            if raw.strip():
                out.append(json.loads(raw))
    return out


def load_drafts():
    """chave -> registro do rascunho (o último lote vence)."""
    d = {}
    for p in sorted(RASCUNHOS.glob('*.jsonl')):
        for r in load_jsonl(p):
            d[r['chave']] = r
    return d


def load_retranslate():
    """Chaves latinas cujo português do DO está errado (texto de outro santo etc.)."""
    out = {}
    if RETRADUZIR.exists():
        for raw in RETRADUZIR.read_text(encoding='utf-8').splitlines():
            if raw.strip() and not raw.startswith('#'):
                k, motivo = raw.split('\t', 1)
                out[key(k)] = motivo
    return out


def db_ro(path):
    import sqlite3
    return sqlite3.connect(f'file:{path}?mode=ro', uri=True)
