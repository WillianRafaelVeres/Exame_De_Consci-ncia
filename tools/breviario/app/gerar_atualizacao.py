"""Etapa 11 — gera a atualização de conteúdo do Breviário (pacote pequeno, enviado por OTA).

O banco grande (assets/breviario/breviario.db, ~16 MB) vai no APK e muda raramente. As revisões da
tradução (Etapa 7) mudam só a coluna portuguesa de alguns blocos e, às vezes, nomes de festas. Este
programa compara o banco do app recém-gerado (build/breviario/breviario-app.db, de aplicar.py) com o
banco empacotado e grava só as diferenças em src/breviario/contentPatch.json, que vai dentro do
código JavaScript (EAS Update) — alguns KB em vez de 16 MB.

O pacote só vale para o banco empacotado de onde foi gerado (campo "base" = SHA-256 do banco). Se o
banco novo mudou além da coluna portuguesa e dos nomes (latim, horas, calendário: por exemplo, depois
da geração completa do motor), o programa recusa e manda trocar o banco inteiro (exportar.py).

Formato:
  {
    "base": "<sha256 do assets/breviario/breviario.db>",
    "version": N,                       # aumenta a cada pacote
    "builtAt": "...", "ptLayerBuiltAt": "...",
    "reviews": <revisões contadas no banco novo>,
    "lines": [[kind, runsJSON], ...],   # linhas novas; referência -1, -2, ... no campo pt
    "blocks": {"<id>": ["<ids das linhas pt, separados por vírgula>", "<pt_status>"] ou "<pt_status>"},
                                        # só o status, quando as linhas não mudaram (aprovações)
    "names": {"<id>": "<nome em português>"}
  }

Uso: python -I tools/breviario/app/gerar_atualizacao.py [--novo build/breviario/breviario-app.db]
"""
import argparse
import datetime as dt
import hashlib
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
BASE = ROOT / 'assets' / 'breviario' / 'breviario.db'
NEW = ROOT / 'build' / 'breviario' / 'breviario-app.db'
PATCH = ROOT / 'src' / 'breviario' / 'contentPatch.json'
MAX_BYTES = 1_500_000   # acima disso, vale mais trocar o banco inteiro


def ro(p):
    return sqlite3.connect(f'file:{p}?mode=ro', uri=True)


def same_structure(b, n):
    """Tudo, menos block.pt/pt_status, name.pt e meta, precisa ser igual."""
    checks = {
        'office': 'SELECT date, hour, hour_id, header_id FROM office ORDER BY date, hour',
        'hour': 'SELECT id, blocks FROM hour ORDER BY id',
        'header': 'SELECT id, data FROM header ORDER BY id',
        'day': 'SELECT * FROM day ORDER BY date',
        'name (latim)': 'SELECT id, la FROM name ORDER BY id',
        'block (latim)': 'SELECT id, la FROM block ORDER BY id',
    }
    bad = [k for k, q in checks.items() if list(b.execute(q)) != list(n.execute(q))]
    # as linhas latinas usadas precisam ser idênticas (mesmo id, mesmo texto)
    if not bad:
        la_ids = set()
        for (la,) in b.execute('SELECT la FROM block'):
            la_ids.update(int(x) for x in la.split(',') if x)
        bl = dict((i, (k, r)) for i, k, r in b.execute('SELECT id, kind, runs FROM line'))
        nl = dict((i, (k, r)) for i, k, r in n.execute('SELECT id, kind, runs FROM line'))
        if any(bl.get(i) != nl.get(i) for i in la_ids):
            bad.append('line (latim)')
    return bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--novo', default=str(NEW))
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    new_path = Path(args.novo)
    base_sha = hashlib.sha256(BASE.read_bytes()).hexdigest()
    b, n = ro(BASE), ro(new_path)

    bad = same_structure(b, n)
    if bad:
        sys.exit('O banco novo mudou além da tradução (' + ', '.join(bad) + '). Não dá para mandar como pacote: '
                 'troque o banco inteiro com tools/breviario/app/exportar.py (precisa de atualização do app).')

    base_lines = {}
    for i, k, r in b.execute('SELECT id, kind, runs FROM line'):
        base_lines[(k, r)] = i
    new_lines = {i: (k, r) for i, k, r in n.execute('SELECT id, kind, runs FROM line')}
    base_blocks = {i: (pt, st) for i, pt, st in b.execute('SELECT id, pt, pt_status FROM block')}

    extra, extra_idx = [], {}
    blocks = {}
    for i, pt, st in n.execute('SELECT id, pt, pt_status FROM block'):
        if base_blocks[i] == (pt, st):
            continue
        refs = []
        for lid in (int(x) for x in pt.split(',') if x):
            row = new_lines[lid]
            if row in base_lines:
                refs.append(str(base_lines[row]))
            else:
                if row not in extra_idx:
                    extra.append(list(row))
                    extra_idx[row] = -len(extra)
                refs.append(str(extra_idx[row]))
        new_ref = ','.join(refs)
        if new_ref == base_blocks[i][0]:
            if st != base_blocks[i][1]:
                blocks[str(i)] = st                  # só o status mudou (aprovação)
        else:
            blocks[str(i)] = [new_ref, st]

    names = {str(i): pt for i, pt in n.execute('SELECT id, pt FROM name')
             if b.execute('SELECT pt FROM name WHERE id = ?', (i,)).fetchone()[0] != pt}

    meta = dict(n.execute('SELECT key, value FROM meta'))
    old = json.loads(PATCH.read_text(encoding='utf-8')) if PATCH.exists() else {}
    version = (old.get('version', 0) + 1) if (old.get('base') == base_sha) else 1
    patch = {
        'base': base_sha,
        'version': version,
        'builtAt': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
        'ptLayerBuiltAt': meta.get('pt_layer_built_at', ''),
        'reviews': int(meta.get('pt_layer_reviews', '0')),
        'lines': extra,
        'blocks': blocks,
        'names': names,
    }
    if not blocks and not names and old.get('base') == base_sha and not old.get('blocks') and not old.get('names'):
        patch['version'] = old.get('version', 0)   # nada mudou: mantém a versão
    body = json.dumps(patch, ensure_ascii=False, separators=(',', ':'))
    if len(body.encode('utf-8')) > MAX_BYTES:
        sys.exit(f'O pacote ficaria com {len(body) // 1024} KB. Melhor trocar o banco inteiro (exportar.py).')
    PATCH.write_text(body + '\n', encoding='utf-8', newline='\n')
    print(json.dumps({'arquivo': str(PATCH.relative_to(ROOT)), 'versao': patch['version'], 'KB': round(len(body) / 1024, 1),
                      'blocos': len(blocks), 'linhas_novas': len(extra), 'nomes': len(names),
                      'revisoes': patch['reviews']}, ensure_ascii=False))


if __name__ == '__main__':
    main()
