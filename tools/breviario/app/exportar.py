"""Etapa 8 — exporta o banco do app para dentro do projeto Expo.

Copia build/breviario/breviario-app.db (Etapa 7) para assets/breviario/breviario.db e gera
src/breviario/dbManifest.ts com a identidade do conteúdo. O app usa o nome do arquivo do manifesto
(breviario-<sha256>.db) para saber se o banco instalado no aparelho é o atual: quando o conteúdo muda
(nova geração, novas revisões), o nome muda, o app importa o banco novo e apaga o antigo.

Antes de copiar, confere:
  - integridade do SQLite (PRAGMA integrity_check);
  - conferir.py da Etapa 7 (latim intacto, cada linha portuguesa explicada);
  - nenhuma linha em inglês ('e') e nenhum bloco com número de status diferente do de linhas.

Uso: python -I tools/breviario/app/exportar.py
"""
import hashlib
import json
import shutil
import sqlite3
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / 'build' / 'breviario' / 'breviario-app.db'
DST = ROOT / 'assets' / 'breviario' / 'breviario.db'
MANIFEST = ROOT / 'src' / 'breviario' / 'dbManifest.ts'
PATCH = ROOT / 'src' / 'breviario' / 'contentPatch.json'


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    if not SRC.exists():
        sys.exit(f'{SRC} não existe: rode tools/breviario/traducao/aplicar.py')
    c = sqlite3.connect(f'file:{SRC}?mode=ro', uri=True)
    ok = c.execute('PRAGMA integrity_check').fetchone()[0]
    if ok != 'ok':
        sys.exit(f'integridade: {ok}')
    meta = dict(c.execute('SELECT key, value FROM meta'))
    bad = 0
    english = 0
    for pt, st in c.execute('SELECT pt, pt_status FROM block'):
        if len(pt.split(',')) != len(st) if pt else st:
            bad += 1
        english += st.count('e')
    if bad or english:
        sys.exit(f'blocos com status inconsistente: {bad}; linhas em inglês: {english}')
    c.close()
    r = subprocess.run([sys.executable, '-I', str(ROOT / 'tools' / 'breviario' / 'traducao' / 'conferir.py')],
                       capture_output=True, text=True, encoding='utf-8')
    if r.returncode != 0:
        sys.exit('conferir.py falhou:\n' + r.stdout[-2000:] + r.stderr[-2000:])

    data = SRC.read_bytes()
    sha = hashlib.sha256(data).hexdigest()
    DST.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(SRC, DST)
    info = {
        'file': f'breviario-{sha[:16]}.db',
        'sha256': sha,
        'bytes': len(data),
        'schemaVersion': int(meta['schema_version']),
        'rangeStart': meta['range_start'],
        'rangeEnd': meta['range_end'],
        'engineId': meta.get('engine_id', meta.get('do_commit', '')),
        'ptLayerBuiltAt': meta.get('pt_layer_built_at', ''),
        'ptDrafts': int(meta.get('pt_layer_drafts', '0')),
        'ptReviews': int(meta.get('pt_layer_reviews', '0')),
    }
    body = json.dumps(info, ensure_ascii=False, indent=2)
    MANIFEST.write_text(
        '// Gerado por tools/breviario/app/exportar.py — não edite à mão.\n'
        '// Identidade do banco em assets/breviario/breviario.db.\n'
        f'export const BREVIARIO_DB = {body} as const;\n',
        encoding='utf-8', newline='\n')
    # banco novo: o pacote de atualização (Etapa 11) recomeça vazio, porque as revisões já estão no banco
    PATCH.write_text(json.dumps({'base': sha, 'version': 0, 'builtAt': '', 'ptLayerBuiltAt': info['ptLayerBuiltAt'],
                                 'reviews': info['ptReviews'], 'lines': [], 'blocks': {}, 'names': {}},
                                separators=(',', ':')) + '\n', encoding='utf-8', newline='\n')
    print(json.dumps({'copiado': str(DST.relative_to(ROOT)), 'MB': round(len(data) / 1048576, 2), **info},
                     ensure_ascii=False))


if __name__ == '__main__':
    main()
