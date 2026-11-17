"""Etapa 7 — monta a fila de tradução: as linhas pendentes, em lotes, com o contexto do bloco.

Cada linha pendente distinta (pela chave de comum.key) entra uma única vez, no bloco mais usado
em que aparece. Os blocos vão em ordem de uso no período (os mais rezados primeiro) e são
agrupados em lotes de cerca de --palavras palavras latinas a traduzir.

Já traduzidas (com rascunho em dados/rascunhos/) não entram de novo.

Saída (fora do git): build/breviario/traducao/lotes/lote-NNN.json e fila.json (resumo).
Uso: python -I fila.py [--palavras 3500]
"""
import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comum  # noqa: E402

_W = re.compile(r'\w+')


def collect(conn):
    """Linhas pendentes por bloco, com contexto. Devolve (blocos, uso, primeiro uso)."""
    lines = {i: (k, json.loads(r)) for i, k, r in conn.execute('SELECT id, kind, runs FROM line')}
    blocks = {i: (la, pt, st) for i, la, pt, st in conn.execute('SELECT id, la, pt, pt_status FROM block')}
    hour_count = Counter()
    first = {}
    for date, hour, hid in conn.execute('SELECT date, hour, hour_id FROM office ORDER BY date, hour'):
        hour_count[hid] += 1
        first.setdefault(hid, (date, hour))
    use = Counter()
    bfirst = {}
    for hid, bl in conn.execute('SELECT id, blocks FROM hour'):
        for b in map(int, bl.split(',')):
            use[b] += hour_count[hid]
            if hid in first and (b not in bfirst or first[hid] < bfirst[b]):
                bfirst[b] = first[hid]
    titles = {d: (la, pt) for d, la, pt in conn.execute(
        'SELECT d.date, n.la, n.pt FROM day d JOIN name n ON n.id = d.title')}
    return lines, blocks, use, bfirst, titles


def pending_in_block(lines, la, pt, st, retr):
    """[(índice na coluna pt, chave, corpo)] das linhas a traduzir do bloco."""
    la_ids = [int(x) for x in la.split(',')] if la else []
    pt_ids = [int(x) for x in pt.split(',')] if pt else []
    pairable = len(la_ids) == len(pt_ids) and all(lines[a][0] == lines[b][0] for a, b in zip(la_ids, pt_ids))
    out = []
    for i, (lid, c) in enumerate(zip(pt_ids, st)):
        kind, runs = lines[lid]
        if c in comum.PENDING:
            _, body, _ = comum.split(kind, runs)
            out.append((i, comum.key(body), body))
        elif c == 't' and pairable and retr:
            lk, lruns = lines[la_ids[i]]
            _, lbody, _ = comum.split(lk, lruns)
            k = comum.key(lbody)
            if k in retr:
                out.append((i, k, lbody))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--palavras', type=int, default=3500)
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    conn = comum.db_ro(comum.ENGINE_DB)
    lines, blocks, use, bfirst, titles = collect(conn)
    retr = comum.load_retranslate()
    done = comum.load_drafts()

    seen = set()
    todo = []          # (uso, bloco, [(i, chave, corpo)])
    for b in sorted(blocks, key=lambda b: (-use[b], b)):
        la, pt, st = blocks[b]
        items = [x for x in pending_in_block(lines, la, pt, st, retr) if x[1] not in seen and x[1] not in done]
        items = [x for x in items if len(x[1]) > 0]
        if not items:
            continue
        for x in items:
            seen.add(x[1])
        todo.append((use[b], b, items))

    out_dir = comum.TRAB / 'lotes'
    out_dir.mkdir(parents=True, exist_ok=True)
    for p in out_dir.glob('lote-*'):
        p.unlink()
    lotes, cur, cur_w = [], [], 0
    for u, b, items in todo:
        w = sum(len(_W.findall(body)) for _, _, body in items)
        if cur and cur_w + w > args.palavras:
            lotes.append(cur)
            cur, cur_w = [], 0
        cur.append((u, b, items))
        cur_w += w
    if cur:
        lotes.append(cur)

    resumo = []
    for n, lote in enumerate(lotes, 1):
        recs = []
        words = 0
        for u, b, items in lote:
            la, pt, st = blocks[b]
            la_ids = [int(x) for x in la.split(',')] if la else []
            pt_ids = [int(x) for x in pt.split(',')] if pt else []
            want = {i: (k, body) for i, k, body in items}
            # contexto: só as linhas vizinhas (até 2 antes e 2 depois) das linhas a traduzir,
            # com as linhas de contexto encurtadas; cada chave aparece por extenso uma só vez.
            n_rows = max(len(la_ids), len(pt_ids))
            near = {j for i in want for j in range(i - 2, i + 3) if 0 <= j < n_rows}
            ctx, skipped, shown = [], 0, set()
            for i in range(n_rows):
                if i not in near:
                    skipped += 1
                    continue
                if skipped:
                    ctx.append({'omitidas': skipped})
                    skipped = 0
                row = {}
                la_txt = comum.plain(lines[la_ids[i]][1]) if i < len(la_ids) else None
                if i in want:
                    k, body = want[i]
                    row['id'] = comum.kid(k)
                    if row['id'] in shown:
                        row['repetida'] = True
                    else:
                        shown.add(row['id'])
                        if la_txt is not None and comum.key(comum.split(lines[la_ids[i]][0], lines[la_ids[i]][1])[1]) != k:
                            row['la'] = la_txt
                        row['traduzir'] = body
                        words += len(_W.findall(body))
                else:
                    if la_txt is not None:
                        row['la'] = la_txt if len(la_txt) <= 160 else la_txt[:160] + '…'
                    if i < len(pt_ids):
                        p = comum.plain(lines[pt_ids[i]][1])
                        row['pt'] = p if len(p) <= 160 else p[:160] + '…'
                ctx.append(row)
            if skipped:
                ctx.append({'omitidas': skipped})
            date, hour = bfirst.get(b, ('', 0))
            t = titles.get(date, ('', ''))
            recs.append({'bloco': b, 'uso': u, 'exemplo': f'{date} {comum.config.HOURS[hour]}',
                         'dia': t[1] or t[0], 'linhas': ctx})
        chaves = {comum.kid(k): k for _, _, items in lote for _, k, _ in items}
        path = out_dir / f'lote-{n:03d}.json'
        # um bloco por linha: o arquivo fica compacto e ainda legível
        body = ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in recs)
        path.write_text(f'{{"lote":{n},"palavras":{words},"blocos":[\n{body}\n]}}\n', encoding='utf-8')
        path.with_suffix('.chaves.json').write_text(json.dumps(chaves, ensure_ascii=False), encoding='utf-8')
        resumo.append({'lote': n, 'blocos': len(lote), 'linhas': len(chaves), 'palavras': words})
    (comum.TRAB / 'fila.json').write_text(json.dumps(resumo, ensure_ascii=False, indent=1), encoding='utf-8')
    tot_l = sum(r['linhas'] for r in resumo)
    tot_w = sum(r['palavras'] for r in resumo)
    print(json.dumps({'lotes': len(resumo), 'linhas': tot_l, 'palavras': tot_w,
                      'ja_traduzidas': len(done), 'retraduzir': len(retr)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
