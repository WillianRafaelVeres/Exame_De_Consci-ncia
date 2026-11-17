#!/usr/bin/env bash
# Prepara as dependências locais do gerador do Breviário (não versionadas):
#   vendor/divinum-officium  -> Divinum Officium num commit fixo (somente web/ e t/)
#   vendor/perl5lib          -> CGI.pm (o resto vem com o Perl do Git for Windows)
#
# Uso: tools/breviario/setup_vendor.sh
set -euo pipefail

DO_COMMIT="d6c806624c9dcff6c715ef2d4abc3c9dee25d412"   # 15/11/2026
CGI_URL="https://cpan.metacpan.org/authors/id/L/LE/LEEJO/CGI-5.02.tar.gz"
CGI_SHA256="47637ad0413c527e00e1249d14dba0c234073ad4bef09746fafd73dd85ded665"

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
VENDOR="$ROOT/vendor"
mkdir -p "$VENDOR"

if [ ! -d "$VENDOR/divinum-officium/.git" ]; then
  git init -q "$VENDOR/divinum-officium"
  git -C "$VENDOR/divinum-officium" remote add origin https://github.com/DivinumOfficium/divinum-officium.git
fi
git -C "$VENDOR/divinum-officium" fetch -q --depth 1 --filter=blob:none origin "$DO_COMMIT"
git -C "$VENDOR/divinum-officium" sparse-checkout set web t
git -C "$VENDOR/divinum-officium" checkout -q -f "$DO_COMMIT"
git -C "$VENDOR/divinum-officium" checkout -q -- .
echo "Divinum Officium em $(git -C "$VENDOR/divinum-officium" rev-parse --short HEAD)"

# Correções locais do motor (Etapa 6): cada patch está documentado em docs/breviario/etapa-06-fidelidade.md
for p in "$ROOT"/tools/breviario/patches/*.patch; do
  git -C "$VENDOR/divinum-officium" apply --whitespace=nowarn "$p"
  echo "patch aplicado: $(basename "$p")"
done

if [ ! -f "$VENDOR/perl5lib/CGI.pm" ]; then
  mkdir -p "$VENDOR/perl5-src" "$VENDOR/perl5lib"
  curl -sSL -o "$VENDOR/perl5-src/CGI.tar.gz" "$CGI_URL"
  echo "$CGI_SHA256  $VENDOR/perl5-src/CGI.tar.gz" | sha256sum -c -
  tar xzf "$VENDOR/perl5-src/CGI.tar.gz" -C "$VENDOR/perl5-src"
  cp -r "$VENDOR"/perl5-src/CGI-*/lib/* "$VENDOR/perl5lib/"
fi
PERL5LIB="$VENDOR/perl5lib" perl -MCGI -e 'print "CGI $CGI::VERSION ok\n"'
