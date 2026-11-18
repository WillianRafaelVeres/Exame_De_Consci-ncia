#!/usr/bin/env bash
# Etapa 12: depois da geração completa com os patches — banco, conferências, tradução, app.
set -e
cd "$(dirname "$0")/../../.."
P=tools/breviario/pipeline
W=11
echo "== 1. geração completa x cache da Etapa 6 (subconjunto + cópias)"
python -I $P/diff_cache.py build/breviario/cache/ptla_subconjunto build/breviario/cache/ptla --workers $W
echo "== 2. banco do motor"
python -I $P/build_db.py --workers $W
python -I $P/kalendarium.py --workers $W
echo "== 3. motor x banco (todas as horas)"
python -I $P/verify.py --workers $W
echo "== 4. conferências"
python -I $P/check_calendar.py || echo "check_calendar: exit $?"
python -I $P/check_rubrics.py || echo "check_rubrics: exit $?"
python -I $P/check_vulgate.py
python -I $P/coverage.py
echo "== 5. tradução"
python -I tools/breviario/traducao/fila.py
python -I tools/breviario/traducao/aplicar.py
python -I tools/breviario/traducao/conferir.py
echo "== 6. app"
python -I tools/breviario/app/exportar.py
node tools/breviario/app/testar_repositorio.mjs
node tools/breviario/app/testar_aprendizado.mjs
python -I tools/breviario/app/gerar_atualizacao.py
node tools/breviario/app/testar_atualizacao.mjs --amostra 3000
npx tsc --noEmit -p .
echo FIM
