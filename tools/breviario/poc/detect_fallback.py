"""Etapa 2 (prova de conceito): detecta linhas da coluna portuguesa que, na
verdade, são texto em inglês (o motor do DO preenche lacunas com inglês).

Compara a hora gerada em Latin|Portugues com a mesma hora em Latin|English:
uma linha da coluna portuguesa que aparece idêntica na coluna inglesa e não
aparece na latina é contada como "inglês no lugar do português".

Uso: python -I detect_fallback.py <dir_pt> <dir_en>
(cada dir contém <data>/<Hora>.json gerados por extract_pairs.py)
"""
import glob
import json
import os
import re
import sys

NEUTRAL = re.compile(r'^[\d\s:.,;*†✠℣℟\[\]()\-–—]*$')


def lines(text):
    return [l.strip() for l in text.split('\n') if l.strip() and not NEUTRAL.match(l.strip())]


def main(dir_pt, dir_en):
    sys.stdout.reconfigure(encoding='utf-8')
    total_lines = total_en = 0
    for f in sorted(glob.glob(os.path.join(dir_pt, '*', '*.json'))):
        rel = os.path.relpath(f, dir_pt)
        pt = json.load(open(f, encoding='utf-8'))
        en = json.load(open(os.path.join(dir_en, rel), encoding='utf-8'))
        en_lines = {l for row in en for l in lines(row['pt'])}
        la_lines = {l for row in pt for l in lines(row['la'])}
        n = leaked = 0
        samples = []
        for row in pt:
            for l in lines(row['pt']):
                n += 1
                if l in en_lines and l not in la_lines:
                    leaked += 1
                    if len(samples) < 2:
                        samples.append(l[:90])
        total_lines += n
        total_en += leaked
        print(f'{rel:30} linhas={n:4} inglês={leaked:4} ({100 * leaked / max(1, n):5.1f}%)  {" | ".join(samples)}')
    print(f'TOTAL linhas={total_lines} inglês={total_en} ({100 * total_en / max(1, total_lines):.1f}%)')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
