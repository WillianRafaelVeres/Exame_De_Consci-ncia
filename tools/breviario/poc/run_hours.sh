#!/usr/bin/env bash
# Etapa 2 (prova de conceito): gera as 8 horas de uma data com o motor local do
# Divinum Officium, em latim e português, nas rubricas de 1960.
#
# Uso: run_hours.sh <MM-DD-AAAA> <pasta-de-saida>
# Requer: vendor/divinum-officium (commit fixo) e vendor/perl5lib (CGI.pm).
set -euo pipefail

DATE="$1"
OUT="$2"
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
ENGINE="$ROOT/vendor/divinum-officium/web/cgi-bin/horas"
export PERL5LIB="$ROOT/vendor/perl5lib"

HOURS=(Matutinum Laudes Prima Tertia Sexta Nona Vespera Completorium)
VERSION='Rubrics%201960%20-%201960'

mkdir -p "$OUT/$DATE"
for h in "${HOURS[@]}"; do
  q="command=pray$h&date1=$DATE&version=$VERSION&lang1=Latin&lang2=Portugues&langfb=English"
  start=$(date +%s%N)
  ( cd "$ENGINE" && REQUEST_METHOD=GET QUERY_STRING="$q" perl officium.pl ) \
    > "$OUT/$DATE/$h.html" 2> "$OUT/$DATE/$h.err"
  end=$(date +%s%N)
  printf '%s\t%s\t%d ms\t%d bytes\t%d stderr-bytes\n' "$DATE" "$h" \
    $(( (end - start) / 1000000 )) "$(wc -c < "$OUT/$DATE/$h.html")" "$(wc -c < "$OUT/$DATE/$h.err")"
done
