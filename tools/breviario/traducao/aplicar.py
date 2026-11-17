"""Etapa 7 — monta o banco do app (breviario-app.db) com a camada de tradução do Custódia.

Parte do banco do motor (breviario.db, conferido contra o Divinum Officium) e muda SÓ a coluna
portuguesa dos blocos (block.pt e block.pt_status); latim, horas, calendário e cabeçalhos ficam iguais.

Para cada linha portuguesa, nesta ordem:
  1. linha do DO ('t') cujo latim está em dados/retraduzir.tsv (português de outro santo) -> vira lacuna;
  2. lacuna ('l', 'm', 'e') com rascunho em dados/rascunhos/ -> rascunho, status 'r';
  3. linha do DO ('t') -> ortografia do Brasil (ortografia.py), status 't';
  4. revisão humana (dados/revisao.jsonl) para o par (latim, português) -> correção aplicada e
     status 'a' (aprovado). Uma revisão vale só para o texto que foi revisto: se o português mudar
     (outro rascunho, outra conversão), a aprovação deixa de valer e a linha volta à fila.

Status no banco do app (block.pt_status):
  t  tradução do DO, não revisada      r  rascunho de tradução por IA, não revisado
  a  revisado e aprovado               l/m/e  pendente (o app mostra o latim)   n  neutro

Uso: python -I aplicar.py
"""
import datetime as dt
import json
import os
import re
import shutil
import sqlite3
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comum  # noqa: E402
import ortografia  # noqa: E402

_W = re.compile(r'\w+')


def review_key(la_ctx, pt_body):
    return comum.kid(la_ctx + '\x1f' + comum.key(pt_body))


def load_reviews():
    """chave do par -> última decisão (aprovar, corrigir ou desfazer). Comentários não decidem."""
    out = {}
    for r in comum.load_jsonl(comum.REVISAO):
        if r['acao'] in ('aprovar', 'corrigir', 'desfazer'):
            out[r['par']] = r
    return out


def la_context(lines, la_ids, pt_ids, i):
    """Texto latino que serve de referência para a linha portuguesa i (a linha par ou o bloco)."""
    if len(la_ids) == len(pt_ids) and all(lines[a][0] == lines[b][0] for a, b in zip(la_ids, pt_ids)):
        k, r = lines[la_ids[i]]
        return comum.key(comum.split(k, r)[1]), True
    return comum.key('\n'.join(comum.plain(lines[a][1]) for a in la_ids)), False


def transform_block(lines, la, pt, st, drafts, retr, reviews, stats):
    la_ids = [int(x) for x in la.split(',')] if la else []
    pt_ids = [int(x) for x in pt.split(',')] if pt else []
    new_lines, new_st = [], []
    for i, (lid, c) in enumerate(zip(pt_ids, st)):
        kind, runs = lines[lid]
        _, body, _ = comum.split(kind, runs)
        ctx, paired = la_context(lines, la_ids, pt_ids, i)
        status = c
        if c == 't' and paired and ctx in retr:
            runs = lines[la_ids[i]][1]         # português de outro santo: vira lacuna (mostra o latim)
            status, body = 'l', ctx
            stats['retraduzir'] += 1
        if status in comum.PENDING:
            d = drafts.get(comum.key(body))
            if d:
                runs = comum.rebuild(kind, runs, d['pt'])
                body, status = d['pt'], 'r'
        elif status == 't':
            runs, ch = ortografia.convert_runs(runs)
            if ch:
                stats['ortografia_linhas'] += 1
            body = comum.split(kind, runs)[1]
        if status in 'tr':
            rv = reviews.get(review_key(ctx, body))
            if rv:
                if rv['acao'] == 'corrigir' and rv.get('novo'):
                    runs = comum.rebuild(kind, runs, rv['novo'])
                    stats['corrigidas'] += 1
                if rv['acao'] in ('aprovar', 'corrigir'):
                    status = 'a'
                    stats['aprovadas'] += 1
        new_lines.append((kind, comum.dumps(runs)))
        new_st.append(status)
    return new_lines, ''.join(new_st)


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    src = comum.ENGINE_DB
    out = comum.APP_DB
    tmp = out.with_suffix('.tmp')
    if tmp.exists():
        tmp.unlink()
    shutil.copyfile(src, tmp)
    db = sqlite3.connect(tmp)
    lines = {i: (k, json.loads(r)) for i, k, r in db.execute('SELECT id, kind, runs FROM line')}
    line_ids = {(k, comum.dumps(r)): i for i, (k, r) in lines.items()}
    next_id = max(lines) + 1
    drafts = comum.load_drafts()
    retr = comum.load_retranslate()
    reviews = load_reviews()
    stats = Counter()

    updates = []
    new_rows = []
    for b, la, pt, st in db.execute('SELECT id, la, pt, pt_status FROM block').fetchall():
        nl, nst = transform_block(lines, la, pt, st, drafts, retr, reviews, stats)
        ids = []
        for row in nl:
            i = line_ids.get(row)
            if i is None:
                i = next_id
                next_id += 1
                line_ids[row] = i
                new_rows.append((i, *row))
            ids.append(str(i))
        nid = ','.join(ids)
        if nid != pt or nst != st:
            updates.append((nid, nst, b))
    db.executemany('INSERT INTO line VALUES (?,?,?)', new_rows)
    db.executemany('UPDATE block SET pt = ?, pt_status = ? WHERE id = ?', updates)
    # linhas portuguesas antigas que nenhum bloco usa mais (grafia de Portugal, latim substituído)
    used = set()
    for la, pt in db.execute('SELECT la, pt FROM block'):
        used.update(int(x) for x in (la + ',' + pt).split(',') if x)
    unused = [(i,) for i in line_ids.values() if i not in used and i < max(lines) + 1]
    db.executemany('DELETE FROM line WHERE id = ?', unused)
    stats['linhas_removidas'] = len(unused)

    # contagem de status por ocorrência (como em build_db.py)
    use = Counter()
    for (hid,) in db.execute('SELECT hour_id FROM office'):
        use[hid] += 1
    bst = dict(db.execute('SELECT id, pt_status FROM block'))
    counts = Counter()
    for hid, bl in db.execute('SELECT id, blocks FROM hour'):
        for x in bl.split(','):
            for c in bst[int(x)]:
                counts[c] += use[hid]
    meta = {
        'pt_status_counts': comum.dumps(dict(counts)),
        'pt_status_legend': ('t=tradução do DO (não revisada), r=rascunho de tradução por IA (não revisado), '
                             'a=revisado e aprovado, l=latim (pendente), m=misto (pendente), '
                             'e=inglês num arquivo português (pendente), n=neutro'),
        'pt_layer_built_at': dt.datetime.now(dt.timezone.utc).isoformat(timespec='seconds'),
        'pt_layer_drafts': str(len(drafts)),
        'pt_layer_reviews': str(len(reviews)),
        'pt_orthography': 'pt-BR (tools/breviario/traducao/ortografia.py)',
    }
    db.executemany('INSERT OR REPLACE INTO meta VALUES (?,?)', meta.items())
    db.commit()
    db.execute('VACUUM')
    db.close()
    os.replace(tmp, out)
    rep = {'db': str(out), 'MB': round(out.stat().st_size / 1048576, 2), 'blocos_alterados': len(updates),
           'linhas_novas': len(new_rows), 'rascunhos': len(drafts), 'revisoes': len(reviews),
           **stats, 'status': dict(counts)}
    print(json.dumps(rep, ensure_ascii=False))


if __name__ == '__main__':
    main()
