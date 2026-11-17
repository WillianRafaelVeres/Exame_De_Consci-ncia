"""Etapa 7 — página local de revisão do português do Breviário.

Mostra uma hora do ofício (data + hora) com latim e português lado a lado, como vai aparecer no app.
Em cada linha portuguesa ainda não aprovada (tradução do DO ou rascunho por IA) há os botões:
  Aprovar   — o texto está certo;
  Corrigir  — edita o texto e salva a correção (vale como aprovada);
  Comentar  — anota uma dúvida, sem aprovar.
Cada ação vira uma linha em tools/breviario/traducao/dados/revisao.jsonl (no git). Depois,
`python -I tools/breviario/traducao/aplicar.py` gera de novo o banco do app com as revisões.

Uma aprovação vale para o par (latim, português): o mesmo texto que aparece em outros dias já fica
aprovado também.

Uso: python -I tools/breviario/traducao/revisao/servidor.py [--porta 8765] [--rede]
     Abre em http://127.0.0.1:8765. Com --rede, aceita conexões da rede local (por exemplo, do
     celular no mesmo Wi-Fi); só use numa rede de confiança, porque não há senha.
"""
import argparse
import datetime as dt
import json
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import aplicar  # noqa: E402
import comum  # noqa: E402

HOURS_PT = ['Matinas', 'Laudes', 'Prima', 'Terça', 'Sexta', 'Noa', 'Vésperas', 'Completas']
LOCK = threading.Lock()


class Data:
    def __init__(self):
        c = comum.db_ro(comum.APP_DB)
        self.lines = {i: (k, json.loads(r)) for i, k, r in c.execute('SELECT id, kind, runs FROM line')}
        self.blocks = {i: (la, pt, st) for i, la, pt, st in c.execute('SELECT id, la, pt, pt_status FROM block')}
        self.hours = {i: [int(x) for x in b.split(',')] for i, b in c.execute('SELECT id, blocks FROM hour')}
        self.office = {(d, h): hid for d, h, hid in c.execute('SELECT date, hour, hour_id FROM office')}
        self.titles = {d: (pt or la) for d, la, pt in c.execute(
            'SELECT d.date, n.la, n.pt FROM day d JOIN name n ON n.id = d.title')}
        c.close()   # não segura o arquivo: aplicar.py pode gerar o banco de novo
        self.drafts = comum.load_drafts()
        self.reviews = {}
        for r in comum.load_jsonl(comum.REVISAO):
            self._remember(r)
        self.total = self._count_pairs()

    def _remember(self, rec):
        """Guarda a última decisão e o último comentário de cada par."""
        cur = dict(self.reviews.get(rec['par'], {}))
        if rec['acao'] == 'comentar':
            cur['comentario'] = rec['comentario']
            cur.setdefault('acao', 'comentar')
        else:
            comment = rec['comentario'] or cur.get('comentario', '')
            cur = dict(rec, comentario=comment)
        self.reviews[rec['par']] = cur

    def _units(self, b):
        la, pt, st = self.blocks[b]
        la_ids = [int(x) for x in la.split(',')] if la else []
        pt_ids = [int(x) for x in pt.split(',')] if pt else []
        out = []
        for i, (lid, c) in enumerate(zip(pt_ids, st)):
            kind, runs = self.lines[lid]
            par = nota = None
            if c in 'tr':
                ctx, _ = aplicar.la_context(self.lines, la_ids, pt_ids, i)
                par = aplicar.review_key(ctx, comum.split(kind, runs)[1])
                if c == 'r':
                    nota = self.drafts.get(ctx, {}).get('nota')
            out.append((lid, c, par, nota))
        return la_ids, pt_ids, out

    def _count_pairs(self):
        pend, done = set(), 0
        for b in self.blocks:
            for _, c, par, _ in self._units(b)[2]:
                if par:
                    pend.add(par)
                elif c == 'a':
                    done += 1
        return {'a_revisar': len(pend), 'aprovadas_no_banco': done}

    def hour(self, date, h):
        hid = self.office.get((date, h))
        if hid is None:
            return None
        blocks = []
        for b in self.hours[hid]:
            la_ids, pt_ids, units = self._units(b)
            rows = []
            for i in range(max(len(la_ids), len(pt_ids))):
                row = {}
                if i < len(la_ids):
                    row['la'] = self.lines[la_ids[i]][1]
                if i < len(units):
                    lid, c, par, nota = units[i]
                    kind, runs = self.lines[lid]
                    row.update({'pt': runs, 'kind': kind, 'status': c})
                    if nota:
                        row['nota'] = nota
                    if par:
                        row['par'] = par
                        row['corpo'] = comum.split(kind, runs)[1]
                        r = self.reviews.get(par)
                        if r:
                            row['revisao'] = {k: r.get(k) for k in ('acao', 'novo', 'comentario', 'revisor', 'data')}
                rows.append(row)
            blocks.append(rows)
        return {'data': date, 'hora': h, 'hora_pt': HOURS_PT[h], 'dia': self.titles.get(date, ''), 'blocos': blocks}

    def save(self, rec):
        with LOCK:
            comum.REVISAO.parent.mkdir(parents=True, exist_ok=True)
            with comum.REVISAO.open('a', encoding='utf-8') as f:
                f.write(comum.dumps(rec) + '\n')
            self._remember(rec)

    def summary(self):
        acts = {}
        for r in self.reviews.values():
            acts[r['acao']] = acts.get(r['acao'], 0) + 1
        return {**self.total, 'revisoes_salvas': acts}


DATA = None


class Handler(BaseHTTPRequestHandler):
    def _send(self, code, body, ctype='application/json; charset=utf-8'):
        data = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, *a):
        pass

    def do_GET(self):
        u = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(u.query).items()}
        if u.path == '/':
            return self._send(200, (HERE / 'pagina.html').read_bytes(), 'text/html; charset=utf-8')
        if u.path == '/api/hora':
            try:
                r = DATA.hour(q.get('data', dt.date.today().isoformat()), int(q.get('hora', 1)))
            except ValueError:
                r = None
            return self._send(200 if r else 404, r or {'erro': 'data fora do período'})
        if u.path == '/api/resumo':
            return self._send(200, DATA.summary())
        return self._send(404, {'erro': 'não encontrado'})

    def do_POST(self):
        if urlparse(self.path).path != '/api/revisar':
            return self._send(404, {'erro': 'não encontrado'})
        n = int(self.headers.get('Content-Length', '0'))
        if n > 200_000:
            return self._send(413, {'erro': 'grande demais'})
        try:
            body = json.loads(self.rfile.read(n).decode('utf-8'))
        except (ValueError, UnicodeDecodeError):
            return self._send(400, {'erro': 'JSON inválido'})
        acao = body.get('acao')
        if acao not in ('aprovar', 'corrigir', 'comentar', 'desfazer') or not body.get('par'):
            return self._send(400, {'erro': 'ação inválida'})
        novo = (body.get('novo') or '').strip()
        if acao == 'corrigir' and (not novo or '\n' in novo):
            return self._send(400, {'erro': 'a correção deve ter uma linha de texto'})
        rec = {'par': body['par'], 'acao': acao, 'original': body.get('original', ''),
               'latim': body.get('latim', ''), 'novo': novo if acao == 'corrigir' else '',
               'comentario': (body.get('comentario') or '').strip(), 'revisor': (body.get('revisor') or '').strip(),
               'data': dt.datetime.now().isoformat(timespec='seconds'),
               'onde': body.get('onde', '')}
        DATA.save(rec)
        return self._send(200, {'ok': True, 'revisao': DATA.reviews[rec['par']]})


def main():
    global DATA
    ap = argparse.ArgumentParser()
    ap.add_argument('--porta', type=int, default=8765)
    ap.add_argument('--rede', action='store_true')
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    if not comum.APP_DB.exists():
        sys.exit('Gere o banco do app antes: python -I tools/breviario/traducao/aplicar.py')
    print('carregando o banco…', flush=True)
    DATA = Data()
    host = '0.0.0.0' if args.rede else '127.0.0.1'
    srv = ThreadingHTTPServer((host, args.porta), Handler)
    print(f'Revisão aberta em http://127.0.0.1:{args.porta}  (Ctrl+C para sair)', flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
