"""Origem de cada linha da coluna portuguesa.

A geração usada no app (variante "ptla") tem o latim como idioma de reserva: onde falta
tradução, o motor põe o texto latino na coluna portuguesa. Aqui classificamos cada linha:

  t  traduzida      texto em português (ainda NÃO revisado: ver Etapa 1)
  l  latim          idêntica a uma linha latina do mesmo bloco -> tradução pendente
  m  mista          rótulo/título em português, mas o conteúdo é latino -> tradução pendente
                    (4 palavras latinas seguidas; igual ao latim sem acentos, com "aleluia";
                    ou "Comemoração: <fim de uma linha latina>")
  e  inglês         texto inglês colado dentro de um arquivo português -> tradução pendente
  n  neutra         sem texto traduzível (números, referências, sinais)

As verificações "e" e a de latim fora do bloco usam o acervo do próprio DO: uma linha da
coluna portuguesa cujas letras (ignorando pontuação e rótulos, com pelo menos 15 letras)
coincidem com uma linha dos arquivos ingleses (ou latinos) não é tradução. Os arquivos
portugueses não são excluídos de propósito: o problema conhecido é justamente texto
inglês colado dentro deles (issues pt-BR #2 e #4).

A comparação ignora diferenças de grafia que o motor aplica só à coluna latina
(j -> i, por exemplo "ejus"/"eius").
"""
import re
import unicodedata

_WS = re.compile(r'\s+')
_NEUTRAL = re.compile(r'^[\s\d:.,;*†✠℣℟\[\]()\-–—_/+]*$')
_REF_ONE = r'(?:[1-4]\.?\s?)?[A-Z][a-zé]{0,5}\.?\s?\d+[:,.]\s?\d+[a-z]?(?:[-–,]\s?\d+[a-z]?)*'
# uma ou mais referências bíblicas: "Sir 44:20; 44:22", "Col 3:22-25; 4:1-2"
_REF = re.compile(r'^' + _REF_ONE + r'(?:\s?;\s?(?:' + _REF_ONE + r'|\d+:\d+[a-z]?(?:[-–]\d+[a-z]?)?))*\.?$')
# Textos que são iguais em latim e em português (não indicam falta de tradução).
# "Amen." aparece assim em várias linhas portuguesas do DO (o padrão é "Amém."): a
# uniformização fica para a revisão (Etapa 7), não é lacuna de tradução.
SAME_IN_BOTH = {'te deum', 'deus', 'deus.', 'amen', 'amen.'}


def norm(s):
    s = unicodedata.normalize('NFC', s)
    s = s.replace('j', 'i').replace('J', 'I')
    return _WS.sub(' ', s).strip()


def _body(line):
    """Texto da linha sem o rótulo vermelho inicial (℣., ℟., Ant., número do verso)."""
    runs = line['runs']
    if len(runs) > 1 and 'red' in runs[0][0].split('.') and len(runs[0][1].strip()) <= 12:
        runs = runs[1:]
    return norm(''.join(t for _, t in runs))


def is_neutral(text):
    t = text.strip()
    return bool(_NEUTRAL.match(t)) or bool(_REF.match(t))


_WORD = re.compile(r'[\wÀ-ÿ]+')


def _shares_latin_run(pt_text, la_word_lists, n=4, min_chars=18):
    """True se a linha portuguesa contém n ou mais palavras latinas seguidas de alguma linha latina."""
    pw = _WORD.findall(pt_text.lower())
    if len(pw) < n:
        return False
    grams = {tuple(pw[i:i + n]) for i in range(len(pw) - n + 1)}
    for lw in la_word_lists:
        for i in range(len(lw) - n + 1):
            g = tuple(lw[i:i + n])
            if g in grams and len(' '.join(g)) >= min_chars:
                return True
    return False


_NONLETTER = re.compile(r'[^a-zæœ]+')


def _fold(s):
    """Texto sem acentos, minúsculo, j -> i, só letras (para comparar latim com latim).

    "aleluia" vira "alleluia": é a única palavra que o tradutor costuma trocar dentro de
    uma linha que, de resto, ficou em latim ("Veníte, adorémus, aleluia").
    """
    s = unicodedata.normalize('NFD', s.lower().replace('j', 'i'))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = _NONLETTER.sub(' ', s).strip()
    return re.sub(r'\baleluia\b', 'alleluia', s)


def _folded_latin(body, la_folded_bodies):
    """True se a linha, sem acentos e com "aleluia" -> "alleluia", é igual a uma linha latina.

    Exige pelo menos 2 palavras além de "alleluia": "Aleluia, aleluia, aleluia" é português.
    """
    f = _fold(body)
    if sum(w != 'alleluia' for w in f.split()) < 2:
        return False
    return f in la_folded_bodies


_LABEL_COLON = re.compile(r'^[^:]{3,20}:\s*(.+)$')


def _latin_after_label(pt_full, la_folded):
    """True se o texto depois de um rótulo português ("Comemoração: ...") é o fim de uma linha latina.

    Ex.: "Comemoração: S. Chrysogoni Martyris" x "Commemoratio S. Chrysogoni Martyris".
    Exige 3 palavras ou mais, para não pegar títulos curtos que o português mantém em
    latim de propósito ("Cântico: Nunc dimittis").
    """
    m = _LABEL_COLON.match(pt_full)
    if not m:
        return False
    tail = _fold(m.group(1))
    if len(tail.split()) < 3:
        return False
    return any(lf == tail or lf.endswith(' ' + tail) for lf in la_folded)


_KEY_DROP = re.compile(r'\{[^}]*\}|\[[^\]]*\]|<[^>]*>')
_LETTERS = re.compile(r'[a-zà-ÿæœǽ]+')


def words(s):
    """Palavras em minúsculas, sem pontuação, rótulos nem marcações (j -> i)."""
    s = unicodedata.normalize('NFC', s).lower().replace('j', 'i')
    s = _KEY_DROP.sub(' ', s)
    return _LETTERS.findall(s)


class CorpusDetector:
    """Detecta linhas portuguesas que, na verdade, são texto inglês ou latino do acervo do DO.

    Indexa sequências de N palavras (como hash) dos arquivos do Ofício em inglês e em latim.
    Uma linha é considerada desse idioma se pelo menos metade das suas palavras estiver
    coberta por sequências encontradas no acervo. Linhas com menos de N palavras não são
    avaliadas (ficam como estão). Roda uma vez por linha única, no processo principal.
    """
    DIRS = ('Tempora', 'Sancti', 'Commune', 'Psalterium')

    def __init__(self, n_en=5, n_la=6):
        import config
        self.n = {'English': n_en, 'Latin': n_la}
        self.grams = {}
        for lang in ('English', 'Latin'):
            base = config.VENDOR / 'divinum-officium' / 'web' / 'www' / 'horas' / lang
            n = self.n[lang]
            g = set()
            for d in self.DIRS:
                for p in (base / d).rglob('*.txt'):
                    for raw in p.read_text(encoding='utf-8', errors='replace').splitlines():
                        if raw.startswith('[') or raw.startswith('@'):
                            continue
                        w = words(raw)
                        for i in range(len(w) - n + 1):
                            g.add(hash(tuple(w[i:i + n])))
            self.grams[lang] = g
        self.cache = {}

    def _coverage(self, w, lang):
        n = self.n[lang]
        if len(w) < n:
            return 0.0
        covered = [False] * len(w)
        g = self.grams[lang]
        for i in range(len(w) - n + 1):
            if hash(tuple(w[i:i + n])) in g:
                for j in range(i, i + n):
                    covered[j] = True
        return sum(covered) / len(w)

    def status(self, text):
        """'e' (inglês), 'l' (latim) ou None (português)."""
        r = self.cache.get(text, 0)
        if r != 0:
            return r
        w = words(text)
        r = None
        if self._coverage(w, 'English') >= 0.5:
            r = 'e'
        elif self._coverage(w, 'Latin') >= 0.5:
            r = 'l'
        self.cache[text] = r
        return r


def classify_block(block):
    """Status de cada linha portuguesa, só com o contexto do bloco (t, l, m, n).

    As linhas 't' devem depois passar por CorpusDetector.status() para virar 'e' ou 'l'
    quando forem texto inglês/latino colado num arquivo português.
    """
    la_full = {norm(''.join(t for _, t in l['runs'])) for l in block['la']}
    la_bodies = [b for b in (_body(l) for l in block['la']) if len(b) >= 12]
    la_body_set = set(la_bodies)
    la_words = [_WORD.findall(x.lower()) for x in la_full]
    la_folded = {_fold(x) for x in la_full}
    la_folded_bodies = {_fold(b) for b in la_bodies}
    out = []
    for line in block['pt']:
        full = norm(''.join(t for _, t in line['runs']))
        body = _body(line)
        if is_neutral(full) or body.lower() in SAME_IN_BOTH:
            out.append('n')
        elif full in la_full or body in la_body_set:
            out.append('l')
        elif (any(lb in full for lb in la_bodies) or _shares_latin_run(full, la_words)
              or _folded_latin(body, la_folded_bodies) or _latin_after_label(full, la_folded)):
            out.append('m')
        else:
            out.append('t')
    return ''.join(out)


def refine(st, pt_lines, detector):
    """Aplica o CorpusDetector às linhas 't' de um bloco."""
    if 't' not in st:
        return st
    out = list(st)
    for i, c in enumerate(st):
        if c == 't':
            r = detector.status(''.join(t for _, t in pt_lines[i]['runs']))
            if r:
                out[i] = r
    return ''.join(out)
