"""Etapa 7 — confere o banco do app (breviario-app.db) contra o banco do motor (breviario.db).

Garante que a camada de tradução só mudou o que devia:
  1. latim, horas, ofícios, cabeçalhos, calendário e nomes: idênticos;
  2. cada linha portuguesa do app é explicada por uma única regra:
       n/l/m/e  igual à do motor (lacuna sem rascunho continua mostrando o latim);
       t        igual à do motor convertida para a ortografia do Brasil;
       r        igual ao rascunho registrado para aquela chave latina;
       a        igual à do motor (convertida) ou ao rascunho, ou à correção registrada na revisão;
  3. nenhuma linha com status 'e' (inglês) vira 't', 'r' ou 'a' sem rascunho ou revisão;
  4. o número de linhas portuguesas de cada bloco não mudou.

Uso: python -I conferir.py
"""
import json
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comum  # noqa: E402
import ortografia  # noqa: E402


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    e = comum.db_ro(comum.ENGINE_DB)
    a = comum.db_ro(comum.APP_DB)
    probs = Counter()
    ex = {}

    def bad(kind, detail):
        probs[kind] += 1
        ex.setdefault(kind, detail)

    for t, cols in (('office', 'date, hour, hour_id, header_id'), ('hour', 'id, blocks'), ('header', 'id, data'),
                    ('day', '*'), ('name', '*')):
        q = f'SELECT {cols} FROM {t} ORDER BY 1, 2'
        if list(e.execute(q)) != list(a.execute(q)):
            bad(f'tabela {t} diferente', t)
    el = {i: (k, json.loads(r)) for i, k, r in e.execute('SELECT id, kind, runs FROM line')}
    al = {i: (k, json.loads(r)) for i, k, r in a.execute('SELECT id, kind, runs FROM line')}
    drafts = comum.load_drafts()
    retr = comum.load_retranslate()
    reviews = {}
    for r in comum.load_jsonl(comum.REVISAO):
        if r['acao'] == 'corrigir':
            reviews.setdefault(comum.key(r['novo']), r)
    eb = {i: (la, pt, st) for i, la, pt, st in e.execute('SELECT id, la, pt, pt_status FROM block')}
    n = Counter()
    for b, la, pt, st in a.execute('SELECT id, la, pt, pt_status FROM block'):
        ela, ept, est = eb[b]
        if [el[int(x)] for x in ela.split(',')] != [al[int(x)] for x in la.split(',')]:
            bad('latim mudou', b)
        epi, api = ept.split(','), pt.split(',')
        if len(epi) != len(api) or len(st) != len(est):
            bad('número de linhas portuguesas mudou', b)
            continue
        for x, y, s0, s1 in zip(epi, api, est, st):
            ek, er = el[int(x)]
            ak, ar = al[int(y)]
            n[s1] += 1
            if ek != ak:
                bad('tipo de linha mudou', b)
            body = comum.key(comum.split(ak, ar)[1])
            conv = ortografia.convert_runs(er)[0]
            if s1 == 'l' and s0 == 't' and body in retr:
                pass   # português de outro santo (retraduzir.tsv) ainda sem rascunho: mostra o latim
            elif s1 in 'nlme':
                if s1 != s0 or (er != ar):
                    bad(f'lacuna/neutra alterada ({s0}->{s1})', (b, comum.plain(ar)[:80]))
            elif s1 == 't':
                if s0 != 't' or ar != conv:
                    bad('tradução do DO não confere com a conversão', (b, comum.plain(ar)[:80]))
            elif s1 == 'r':
                if not any(d['pt'] and comum.key(d['pt']) == body for d in [drafts.get(comum.key(comum.split(ek, er)[1]))]
                           if d) and not _retranslated(body, drafts):
                    bad('rascunho sem registro', (b, comum.plain(ar)[:80]))
            elif s1 == 'a':
                ok = (ar == conv or body in reviews or _retranslated(body, drafts)
                      or any(d and comum.key(d['pt']) == body for d in [drafts.get(comum.key(comum.split(ek, er)[1]))]))
                if not ok:
                    bad('aprovada sem origem', (b, comum.plain(ar)[:80]))
            else:
                bad(f'status desconhecido {s1}', b)
            if s0 == 'e' and s1 in 'tra' and s1 != 'r' and body not in reviews:
                bad('inglês exibido', (b, comum.plain(ar)[:80]))
    rep = {'linhas_conferidas': sum(n.values()), 'por_status': dict(n), 'problemas': sum(probs.values()),
           'tipos': dict(probs), 'exemplos': {k: str(v) for k, v in ex.items()}}
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    sys.exit(1 if probs else 0)


_RT = None


def _retranslated(body, drafts):
    """Rascunho de uma linha de retraduzir.tsv (o corpo é a tradução de uma chave latina listada)."""
    global _RT
    if _RT is None:
        retr = comum.load_retranslate()
        _RT = {comum.key(drafts[k]['pt']) for k in retr if k in drafts}
    return body in _RT


if __name__ == '__main__':
    main()
