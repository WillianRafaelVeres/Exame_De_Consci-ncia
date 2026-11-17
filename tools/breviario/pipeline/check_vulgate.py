"""Etapa 6 — confere o latim bíblico do banco com a Vulgata Clementina (fonte independente do DO).

Compara, verso a verso, todo texto do banco que traz referência bíblica:
  - salmos ("92:1 Dóminus regnávit…"), sob o título "Psalmus 92";
  - cânticos ("3:57 Benedícite…"), sob o título "Canticum …";
  - lições e capítulos numerados ("1 Verbum Dómini…"), sob um título de referência ("Mic 1:1-3").

A Vulgata vem de build/breviario/external/vulgata/usfm (ebible.org, latVUC, domínio público).
A comparação ignora acentos, maiúsculas, pontuação, os sinais do canto (* † ‡ +) e diferenças só de
grafia (j/i, æ/œ/e, tanquam/tamquam, exs-/ex-). Uma linha do banco que é parte de um verso
(salmos divididos em "a" e "b") conta como igual se as palavras aparecem na mesma ordem.

Uso: python -I check_vulgate.py
     grava build/breviario/vulgate_check.json e docs/breviario/fidelidade/vulgata-diferencas.csv
     (as linhas diferentes ou quase iguais, para conferência humana com um breviário impresso)
"""
import difflib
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

USFM = config.BUILD / 'external' / 'vulgata' / 'usfm'

BOOKS = {
    'Gen': 'GEN', 'Exod': 'EXO', 'Lev': 'LEV', 'Num': 'NUM', 'Deut': 'DEU', 'Ios': 'JOS', 'Iudic': 'JDG',
    'Ruth': 'RUT', '1 Reg': '1SA', '2 Reg': '2SA', '3 Reg': '1KI', '4 Reg': '2KI', '1 Par': '1CH',
    '2 Par': '2CH', 'Esdr': 'EZR', 'Neh': 'NEH', 'Tob': 'TOB', 'Idt': 'JDT', 'Iudith': 'JDT', 'Esth': 'EST',
    'Iob': 'JOB', 'Ps': 'PSA', 'Prov': 'PRO', 'Eccl': 'ECC', 'Cant': 'SNG', 'Sap': 'WIS', 'Sir': 'SIR',
    'Isa': 'ISA', 'Ier': 'JER', 'Lam': 'LAM', 'Bar': 'BAR', 'Ezec': 'EZK', 'Ezech': 'EZK', 'Ezek': 'EZK',
    'Dan': 'DAN', 'Osee': 'HOS', 'Ioel': 'JOL', 'Amos': 'AMO', 'Abd': 'OBA', 'Ionas': 'JON', 'Mic': 'MIC',
    'Nah': 'NAM', 'Hab': 'HAB', 'Soph': 'ZEP', 'Agg': 'HAG', 'Zach': 'ZEC', 'Mal': 'MAL', '1 Mac': '1MA',
    '2 Mac': '2MA', 'Matt': 'MAT', 'Marc': 'MRK', 'Luc': 'LUK', 'Ioannes': 'JHN', 'Act': 'ACT', 'Acts': 'ACT',
    'Rom': 'ROM', '1 Cor': '1CO', '2 Cor': '2CO', 'Gal': 'GAL', 'Eph': 'EPH', 'Phil': 'PHP', 'Col': 'COL',
    '1 Thess': '1TH', '2 Thess': '2TH', '1 Tim': '1TI', '2 Tim': '2TI', 'Titus': 'TIT', 'Phlm': 'PHM',
    'Heb': 'HEB', 'Iac': 'JAS', 'Ias': 'JAS', '1 Pet': '1PE', '1 Petri': '1PE', '2 Pet': '2PE',
    '1 Ioann': '1JN', '1 Ioannes': '1JN', '2 Ioannes': '2JN', '3 Ioannes': '3JN', 'Iudas': 'JUD',
    'Apo': 'REV', 'Apoc': 'REV',
}
CANTICLES = {
    'Trium Puerorum': 'DAN', 'Zachariæ': 'LUK', 'B. Mariæ Virginis': 'LUK', 'Simeonis': 'LUK', 'Ieremiæ': 'JER',
    'Isaiæ': 'ISA', 'Ecclesiastici': 'SIR', 'Tobiæ': 'TOB', 'Iudith': 'JDT', 'David': '1CH', 'Ezechiæ': 'ISA',
    'Annæ': '1SA', 'Habacuc': 'HAB',
}
_REF_TITLE = re.compile(r'^((?:\d )?[A-Z][A-Za-zæ]*)\.? ?(\d+):(\d+)')
_CV_LINE = re.compile(r'^(\d+):(\d+)[a-z]?\s+(.*)$')
_V_LINE = re.compile(r'^(\d+)[a-z]?\s+(.*)$')


def norm_words(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = s.replace('j', 'i').replace('æ', 'e').replace('œ', 'e').replace('ae', 'e').replace('oe', 'e')
    s = re.sub(r'\([^)]*\)|\[\d+\]', ' ', s)  # (Aleph), (14a), [3] do DO; os colchetes da Vulgata ficam
    w = re.findall(r'[a-z]+', s)
    out = []
    for x in w:
        x = x.replace('nq', 'mq').replace('michi', 'mihi').replace('ii', 'i').replace('intellig', 'intelleg')
        x = x.replace('ph', 'f').replace('th', 't').replace('y', 'i')
        if x.startswith('exs'):
            x = 'ex' + x[3:]
        x = x.replace('bracch', 'brach').replace('quotid', 'cotid').replace('eumd', 'eund').replace('eamd', 'eand')
        x = x.replace('sepulch', 'sepulc').replace('venund', 'venumd').replace('adulesc', 'adolesc')
        out.append(x)
    # palavras escritas juntas ou separadas conforme a edição
    joined, i = [], 0
    while i < len(out):
        pair = ' '.join(out[i:i + 2])
        if pair in ('et si', 'paulo minus', 'id ipsum', 'post modum', 'quam ob', 'ne quando', 'si quidem',
                    'etiam si', 'vobis ipsis', 'nobis ipsis', 'semet ipsum', 'met ipsum'):
            joined.append(pair.replace(' ', ''))
            i += 2
        else:
            joined.append(out[i])
            i += 1
    return joined


def load_vulgate():
    verses = {}
    for p in USFM.glob('*.usfm'):
        text = p.read_text(encoding='utf-8', errors='replace')
        book = re.search(r'\\id (\w+)', text)[1]
        text = re.sub(r'\\f .*?\\f\*', ' ', text, flags=re.S)
        # marcas internas (itálico das letras hebraicas, acréscimos etc.), menos capítulo e verso
        text = re.sub(r'\\(?!c |v )[a-z]+\d*\*?', ' ', text)
        chap = None
        for m in re.finditer(r'\\c (\d+)|\\v (\d+) ([^\\]*)', text):
            if m[1]:
                chap = int(m[1])
            elif chap is not None:
                verses[(book, chap, int(m[2]))] = verses.get((book, chap, int(m[2])), '') + ' ' + m[3]
    return {k: norm_words(v) for k, v in verses.items()}


def contained(sub, full):
    """True se as palavras de sub aparecem em full, na mesma ordem e seguidas."""
    n = len(sub)
    return any(full[i:i + n] == sub for i in range(len(full) - n + 1))


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    if not USFM.exists():
        sys.exit(f'Vulgata não encontrada em {USFM} (ver README)')
    vg = load_vulgate()
    conn = sqlite3.connect(f'file:{config.BUILD / "breviario.db"}?mode=ro', uri=True)
    lines = {i: (k, ''.join(t for _, t in json.loads(r))) for i, k, r in conn.execute('SELECT id, kind, runs FROM line')}
    seen = set()
    book_words = {}
    stats = Counter()
    diffs = defaultdict(list)
    for (la,) in conn.execute('SELECT la FROM block'):
        book = chap = None
        kind_ctx = None
        last_v = None
        for lid in (int(x) for x in la.split(',') if x):
            k, t = lines[lid]
            t = t.strip()
            if k in ('title', 'heading'):
                m = re.match(r'^Psalmus (\d+)', t)
                if m:
                    book, chap, kind_ctx = 'PSA', int(m[1]), 'salmo'
                    continue
                m = re.match(r'^Canticum (.+?)(?: \[\d+\])?$', t)
                if m:
                    book, chap, kind_ctx = CANTICLES.get(m[1]), None, 'cântico'
                    continue
                m = _REF_TITLE.match(t)
                if m and m[1] in BOOKS:
                    if kind_ctx == 'cântico' and book:
                        continue  # referência do cântico: o livro já veio do título
                    book, chap, kind_ctx = BOOKS[m[1]], int(m[2]), 'leitura'
                    last_v = None
                    continue
                if k == 'heading':
                    book = chap = kind_ctx = None
                continue
            if not book:
                continue
            m = _CV_LINE.match(t)
            if m:
                key = (book, int(m[1]), int(m[2]))
                body = m[3]
            elif kind_ctx == 'leitura' and (m := _V_LINE.match(t)):
                v = int(m[1])
                if last_v is not None and v < last_v:
                    chap += 1  # a leitura passou para o capítulo seguinte
                last_v = v
                key = (book, chap, v)
                body = m[2]
            else:
                continue
            if (lid, key) in seen:
                continue
            seen.add((lid, key))
            stats[kind_ctx, 'linhas'] += 1
            w = norm_words(body)
            if not w:
                continue
            # janela: o capítulo citado e os vizinhos (as edições numeram versos de modo diferente)
            bk, ch, vs = key
            window = []
            for c in (ch - 1, ch, ch + 1):
                v = 1
                while (bk, c, v) in vg or v < 3:
                    window += vg.get((bk, c, v), [])
                    v += 1
            if not window:
                stats[kind_ctx, 'sem_verso_na_vulgata'] += 1
                diffs[kind_ctx + ':sem_verso'].append({'ref': '%s %d:%d' % key, 'do': t[:120]})
                continue
            if contained(w, window):
                stats[kind_ctx, 'igual'] += 1
                continue
            if contained(w, book_words.setdefault(bk, [x for (b2, c2, v2), ws in sorted(vg.items())
                                                       if b2 == bk for x in ws])):
                stats[kind_ctx, 'igual_outro_capitulo'] += 1  # a referência do DO aponta outro capítulo
                continue
            # melhor trecho da janela com o mesmo tamanho (aprox.)
            best, best_ops = 0.0, []
            n = len(w)
            for i in range(0, max(1, len(window) - n + 1)):
                seg = window[max(0, i - 2):i + n + 2]
                if not set(w[:3]) & set(seg[:6]) and i % 4:
                    continue
                sm = difflib.SequenceMatcher(None, w, seg, autojunk=False)
                r = sm.ratio()
                if r > best:
                    best = r
                    best_ops = [(op, ' '.join(w[a1:b1]), ' '.join(seg[c1:d1]))
                                for op, a1, b1, c1, d1 in sm.get_opcodes() if op != 'equal']
            band = 'quase_igual' if best >= 0.85 else 'diferente'
            stats[kind_ctx, band] += 1
            diffs[kind_ctx + ':' + band].append({'ref': '%s %d:%d' % key, 'ratio': round(best, 3),
                                                 'do': t[:160], 'mudancas': best_ops[:6]})
    report = {'contagem': {f'{a}:{b}': n for (a, b), n in sorted(stats.items())},
              'diferencas': {k: v for k, v in diffs.items()}}
    (config.BUILD / 'vulgate_check.json').write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding='utf-8')
    import csv
    dst = config.ROOT / 'docs' / 'breviario' / 'fidelidade'
    dst.mkdir(parents=True, exist_ok=True)
    with open(dst / 'vulgata-diferencas.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f)
        w.writerow(['tipo', 'grau', 'referencia', 'semelhanca', 'texto_no_banco', 'mudancas_em_relacao_a_vulgata'])
        for key in sorted(diffs):
            kind, band = key.split(':')
            if band not in ('diferente', 'quase_igual'):
                continue
            for x in sorted(diffs[key], key=lambda x: x['ratio']):
                ops = '; '.join(f'{op}: «{a}» -> «{b}»' for op, a, b in x['mudancas'])
                w.writerow([kind, band.replace('_', ' '), x['ref'], x['ratio'], x['do'], ops])
    print(json.dumps(report['contagem'], ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
