"""Etapa 2 (prova de conceito): mede o tamanho dos ofícios gerados e o ganho
de eliminar textos repetidos.

Uso: python -I measure_size.py <dir>   (dir contém <data>/<Hora>.json)
"""
import glob
import gzip
import json
import os
import sys


def main(d):
    sys.stdout.reconfigure(encoding='utf-8')
    files = sorted(glob.glob(os.path.join(d, '*', '*.json')))
    days = {os.path.basename(os.path.dirname(f)) for f in files}
    raw = 0
    rows = lines = 0
    uniq_rows, uniq_lines = {}, {}
    for f in files:
        for r in json.load(open(f, encoding='utf-8')):
            key = r['la'] + '\x00' + r['pt']
            raw += len(key.encode('utf-8'))
            rows += 1
            uniq_rows.setdefault(key, len(uniq_rows))
            for side in ('la', 'pt'):
                for l in r[side].split('\n'):
                    lines += 1
                    uniq_lines.setdefault(l, len(uniq_lines))

    def size(store):
        blob = '\n'.join(store).encode('utf-8')
        return len(blob), len(gzip.compress(blob, 9))

    ur, urz = size(uniq_rows)
    ul, ulz = size(uniq_lines)
    mb = 1024 * 1024
    print(f'dias={len(days)} horas={len(files)}')
    print(f'texto bruto (sem deduplicar): {raw / mb:.2f} MB ({raw / len(days) / 1024:.0f} KB/dia)')
    print(f'blocos (linhas da tabela): {rows} total, {len(uniq_rows)} únicos -> {ur / mb:.2f} MB ({urz / mb:.2f} MB gzip)')
    print(f'linhas de texto: {lines} total, {len(uniq_lines)} únicas -> {ul / mb:.2f} MB ({ulz / mb:.2f} MB gzip)')
    print(f'referências por dia: {rows / len(days):.0f} blocos, {lines / len(days):.0f} linhas')


if __name__ == '__main__':
    main(sys.argv[1])
