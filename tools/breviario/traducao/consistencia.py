"""Etapa 7 — passada de consistência nos rascunhos de tradução (depois de todos os lotes).

1. Letras hebraicas (Lamentações): a tradução começa com a mesma letra do latim, na forma latina
   ("Aleph.", "Beth."...), como no saltério do DO. Alguns lotes usaram formas portuguesas ("Alef.").
2. Responsórios: a linha que começa com "*" repete a parte final do ℟ anterior. Se o latim da linha
   "*" é igual ao fim do ℟ latino, o português dela passa a ser exatamente o fim do ℟ português
   (do mesmo bloco, depois do "*"). Só vale quando as duas linhas são rascunhos, para não mexer
   no português do DO.

Os rascunhos são reescritos nos próprios arquivos de dados/rascunhos/, e cada mudança é listada.
Uso: python -I consistencia.py [--aplicar]
"""
import argparse
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comum  # noqa: E402

HEB = ('Aleph', 'Beth', 'Ghimel', 'Gimel', 'Daleth', 'He', 'Vau', 'Zain', 'Heth', 'Teth', 'Iod', 'Caph',
       'Lamed', 'Mem', 'Nun', 'Samech', 'Ain', 'Phe', 'Sade', 'Coph', 'Res', 'Sin', 'Thau')
_HEB = re.compile(r'^(' + '|'.join(HEB) + r')\.\s')
_PT_LETTER = re.compile(r'^[^\s.]{1,8}\.\s')


def hebrew(drafts):
    out = {}
    for k, r in drafts.items():
        m = _HEB.match(k)
        if not m:
            continue
        letter = m.group(1) + '. '
        pt = r['pt']
        if pt.startswith(letter):
            continue
        new = letter + _PT_LETTER.sub('', pt, count=1) if _PT_LETTER.match(pt) else letter + pt
        out[k] = (pt, new, 'letra hebraica na forma latina')
    return out


def responsories(drafts):
    """Linha '*' de rascunho cujo latim é o fim do ℟ latino do mesmo bloco."""
    conn = comum.db_ro(comum.ENGINE_DB)
    lines = {i: (k, json.loads(r)) for i, k, r in conn.execute('SELECT id, kind, runs FROM line')}
    out = {}
    for la, pt in conn.execute('SELECT la, pt FROM block'):
        la_ids = [int(x) for x in la.split(',')] if la else []
        for i, lid in enumerate(la_ids):
            body = comum.key(comum.split(*lines[lid])[1])
            if not body.startswith('*'):
                continue
            # o ℟ anterior que contém "*"
            for j in range(i - 1, max(-1, i - 6), -1):
                rb = comum.key(comum.split(*lines[la_ids[j]])[1])
                if '*' in rb and not rb.startswith('*'):
                    tail_la = '* ' + rb.split('*', 1)[1].strip()
                    if comum.key(tail_la) != body:
                        break
                    if body in drafts and rb in drafts:
                        rpt = drafts[rb]['pt']
                        if '*' not in rpt:
                            break
                        want = '* ' + rpt.split('*', 1)[1].strip()
                        cur = drafts[body]['pt']
                        if comum.key(want) != comum.key(cur) and body not in out:
                            out[body] = (cur, want, 'parte repetida do responsório igual ao ℟')
                    break
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--aplicar', action='store_true')
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    drafts = comum.load_drafts()
    changes = {**hebrew(drafts), **responsories(drafts)}
    for k, (a, b, why) in sorted(changes.items()):
        print(f'[{why}]\n  antes: {a[:150]}\n  depois: {b[:150]}')
    print(json.dumps({'mudancas': len(changes)}, ensure_ascii=False))
    if not args.aplicar or not changes:
        return
    for p in sorted(comum.RASCUNHOS.glob('*.jsonl')):
        recs = comum.load_jsonl(p)
        dirty = False
        for r in recs:
            c = changes.get(r['chave'])
            if c and r['pt'] == c[0] and drafts[r['chave']] is not None:
                r['pt'] = c[1]
                r['ajuste'] = c[2]
                dirty = True
        if dirty:
            p.write_text(''.join(comum.dumps(r) + '\n' for r in recs), encoding='utf-8')


if __name__ == '__main__':
    main()
