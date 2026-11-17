"""Configuração do gerador do Breviário (Etapa 3)."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
VENDOR = ROOT / 'vendor'
ENGINE_DIR = VENDOR / 'divinum-officium' / 'web' / 'cgi-bin' / 'horas'
PERL5LIB = VENDOR / 'perl5lib'
BUILD = ROOT / 'build' / 'breviario'
CACHE = BUILD / 'cache'

# Divinum Officium fixado (mesmo valor de tools/breviario/setup_vendor.sh)
DO_COMMIT = 'd6c806624c9dcff6c715ef2d4abc3c9dee25d412'
DO_VERSION = 'Rubrics 1960 - 1960'

# Correções locais do motor (Etapa 6), aplicadas por setup_vendor.sh. A identidade do motor usada
# no cache e no banco é o commit + um resumo dos patches, para nunca misturar gerações.
PATCHES = sorted((ROOT / 'tools' / 'breviario' / 'patches').glob('*.patch'))


def _patch_id():
    import hashlib
    h = hashlib.sha256()
    for p in PATCHES:
        h.update(p.name.encode() + b'|' + p.read_bytes())
    return h.hexdigest()[:12] if PATCHES else 'sem-patches'


ENGINE_ID = f'{DO_COMMIT}+{_patch_id()}'

# Versão do formato do banco. Aumentar quando o esquema mudar.
SCHEMA_VERSION = 2  # 2: tabela day (Etapa 4)
# Versão do analisador (parse.py). Aumentar quando a extração mudar, para invalidar o cache.
PARSER_VERSION = 1

HOURS = ['Matutinum', 'Laudes', 'Prima', 'Tertia', 'Sexta', 'Nona', 'Vespera', 'Completorium']

# Variantes de geração:
#   ptla: Latin | Portugues, com o latim como idioma de reserva (o que vai para o app;
#         o motor nunca põe inglês no lugar de uma tradução que falta. Inglês colado dentro
#         de arquivos portugueses é detectado e marcado com status "e", e o app não o exibe).
#   pten: Latin | Portugues, com o inglês como reserva (o que o site mostra). Usada só
#         para validar a detecção de lacunas da tradução.
VARIANTS = {
    'ptla': {'lang1': 'Latin', 'lang2': 'Portugues', 'langfb': 'Latin'},
    'pten': {'lang1': 'Latin', 'lang2': 'Portugues', 'langfb': 'English'},
}

DEFAULT_START = '2025-01-01'
DEFAULT_END = '2045-12-31'
