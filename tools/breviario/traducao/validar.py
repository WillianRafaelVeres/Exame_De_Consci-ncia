"""Etapa 7 — confere a saída de um lote de tradução e, se pedido, incorpora ao repositório.

Entrada:  build/breviario/traducao/saidas/lote-NNN.json  ({id: tradução})
Chaves:   build/breviario/traducao/lotes/lote-NNN.chaves.json  ({id: texto latino})
Notas:    build/breviario/traducao/saidas/lote-NNN.notas.json ({id: dúvida do tradutor}, opcional)
Saída:    tools/breviario/traducao/dados/rascunhos/lote-NNN.jsonl (com --incorporar)

Erros (a linha NÃO entra): id faltando ou a mais; vazia ou com quebra de linha; quantidade de
"*" ou "†" diferente do latim; latim que sobrou (4 palavras latinas seguidas do original, ou
maioria das palavras iguais às do latim); grafia de Portugal (acção, baptismo, há-de, cousa…);
linha que começa com letra no latim e não começa com letra no português.
Avisos (entra, mas fica listada): tamanho muito diferente do latim; números diferentes.

Uso: python -I validar.py NNN [NNN...] [--incorporar] [--modelo claude-opus-5-5]
"""
import argparse
import datetime as dt
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import comum  # noqa: E402

_LET = re.compile(r'[a-zà-ÿæœ]+')
_NUM = re.compile(r'\d+')
# Grafias de Portugal (anteriores ou não ao Acordo) que não se usam no Brasil.
_PT_PT = re.compile(
    r'\b(\w*[aeo]cç\w*|adopç\w*|baptis\w*|\w*ptis[mt]\w*|act[oa]s?|fact[oa]s?|exact\w*|recto\w*|recta\w*|direct\w*|'
    r'objecto\w*|protect\w*|colect\w*|selecç\w*|óptim\w*|ópti\w*|excepto|excepç\w*|súbdit\w*|'
    r'ant[óo]ni[oa]|género\w*|génio\w*|prémio\w*|académ\w*|económ\w*|fenóm\w*|ténue\w*|'
    r'cous[ao]s?|hei-de|há-de|hás-de|hão-de|heis-de|registo\w*|eléctr\w*|tecto\w*|ceptro\w*|'
    r'assumpç\w*|redempç\w*|sumptu\w*|egipto|nocturn\w*|baptizad\w*|adopt\w*|afect\w*|'
    r'efectiv\w*|refect\w*|abjecç\w*|projecto\w*|trajecto\w*|insect\w*|dilect\w*|predilect\w*|'
    r'elect\w*)\b', re.I)
# formas que o Brasil também usa
_PT_PT_OK = {'facção', 'facções', 'infecção', 'infecções', 'electrum'}


def fold(s):
    s = unicodedata.normalize('NFD', s.lower().replace('j', 'i'))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return _LET.findall(s)


def problems(src, pt):
    err, warn = [], []
    if not isinstance(pt, str) or not pt.strip():
        return ['vazia'], warn
    if '\n' in pt:
        err.append('quebra de linha')
    for sign in ('*', '†'):
        if src.count(sign) != pt.count(sign):
            err.append(f'{sign}: latim {src.count(sign)}, português {pt.count(sign)}')
    ws, wp = fold(src), fold(pt)
    grams = {tuple(ws[i:i + 4]) for i in range(len(ws) - 3)}
    caps = [t[:1].isupper() for t in re.findall(r'[^\W\d_]+', unicodedata.normalize('NFC', pt))]
    for i in range(len(wp) - 3):
        g = tuple(wp[i:i + 4])
        names = len(caps) == len(wp) and sum(caps[i:i + 4]) >= 3   # lista de nomes próprios
        if g in grams and len(' '.join(g)) >= 16 and not names:
            err.append('latim que sobrou: ' + ' '.join(g))
            break
    long_p = [w for w in wp if len(w) >= 4]
    if len(long_p) >= 6:
        lat = set(ws)
        same = sum(w in lat for w in long_p) / len(long_p)
        if same > 0.6:
            err.append(f'parece latim ({same:.0%} das palavras iguais ao original)')
    bad = [m.group(0) for m in _PT_PT.finditer(pt) if m.group(0).lower() not in _PT_PT_OK]
    if bad:
        err.append('grafia de Portugal: ' + ', '.join(sorted(set(bad))))
    if src[:1].isalpha() and not pt[:1].isalpha():
        err.append('não começa com letra')
    if len(ws) >= 8:
        r = len(wp) / len(ws)
        if r < 0.7 or r > 2.3:
            warn.append(f'tamanho: {len(wp)} palavras para {len(ws)} em latim')
    if sorted(_NUM.findall(src)) != sorted(_NUM.findall(pt)):
        warn.append(f'números: latim {_NUM.findall(src)}, português {_NUM.findall(pt)}')
    return err, warn


def check(n):
    chaves = json.loads((comum.TRAB / 'lotes' / f'lote-{n:03d}.chaves.json').read_text(encoding='utf-8'))
    out_p = comum.TRAB / 'saidas' / f'lote-{n:03d}.json'
    if not out_p.exists():
        return None, {'lote': n, 'erro': 'saída não encontrada'}
    try:
        out = json.loads(out_p.read_text(encoding='utf-8'))
    except json.JSONDecodeError as e:
        return None, {'lote': n, 'erro': f'JSON inválido: {e}'}
    ok, errs, warns = {}, {}, {}
    for i, src in chaves.items():
        if i not in out:
            errs[i] = ['faltando']
            continue
        e, w = problems(src, out[i])
        if e:
            errs[i] = e
        else:
            ok[i] = out[i].strip()
        if w:
            warns[i] = w
    extra = sorted(set(out) - set(chaves))
    rep = {'lote': n, 'linhas': len(chaves), 'aceitas': len(ok), 'erros': len(errs), 'avisos': len(warns),
           'a_mais': extra, 'detalhe_erros': errs, 'detalhe_avisos': warns}
    return (chaves, ok), rep


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('lotes', nargs='+', type=int)
    ap.add_argument('--incorporar', action='store_true')
    ap.add_argument('--modelo', default='claude-opus-5-5')
    args = ap.parse_args()
    sys.stdout.reconfigure(encoding='utf-8')
    for n in args.lotes:
        res, rep = check(n)
        rp = comum.TRAB / 'saidas' / f'lote-{n:03d}.relatorio.json'
        rp.parent.mkdir(parents=True, exist_ok=True)
        rp.write_text(json.dumps(rep, ensure_ascii=False, indent=1), encoding='utf-8')
        print(json.dumps({k: v for k, v in rep.items() if not k.startswith('detalhe')}, ensure_ascii=False))
        for i, e in list(rep.get('detalhe_erros', {}).items())[:30]:
            print('  ERRO', i, '; '.join(e))
        if args.incorporar and res:
            chaves, ok = res
            hoje = dt.date.today().isoformat()
            comum.RASCUNHOS.mkdir(parents=True, exist_ok=True)
            np_ = comum.TRAB / 'saidas' / f'lote-{n:03d}.notas.json'
            notas = json.loads(np_.read_text(encoding='utf-8')) if np_.exists() else {}
            recs = sorted(({'chave': comum.key(chaves[i]), 'pt': ok[i], 'lote': n,
                            'autor': f'IA ({args.modelo})', 'data': hoje,
                            **({'nota': notas[i]} if notas.get(i) else {})} for i in ok), key=lambda r: r['chave'])
            path = comum.RASCUNHOS / f'lote-{n:03d}.jsonl'
            old = {r['chave']: r for r in comum.load_jsonl(path)}
            for r in recs:
                old[r['chave']] = r
            path.write_text(''.join(comum.dumps(old[k]) + '\n' for k in sorted(old)), encoding='utf-8')
            print(f'  incorporadas {len(recs)} linhas em {path.name}')


if __name__ == '__main__':
    main()
