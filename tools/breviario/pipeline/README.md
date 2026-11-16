# Gerador do banco do Breviário

Ferramentas de **desenvolvimento** (não vão para o app). Geram `build/breviario/breviario.db` a partir do motor do Divinum Officium, nas rubricas de 1960.

## Requisitos

- Perl do Git for Windows (ou qualquer Perl 5 com `HTML::Entities`, `JSON::PP`, `Encode`)
- Python 3.10 ou mais recente (só a biblioteca padrão)
- `tools/breviario/setup_vendor.sh` executado uma vez: baixa o DO no commit fixo e o `CGI.pm`

## Passos

```bash
tools/breviario/setup_vendor.sh
python -I tools/breviario/pipeline/generate.py            # 2025–2045, demora horas; retoma de onde parou
python -I tools/breviario/pipeline/build_db.py            # monta build/breviario/breviario.db
python -I tools/breviario/pipeline/kalendarium.py         # Etapa 4: grava o calendário (tabelas day e name)
python -I tools/breviario/pipeline/verify.py              # confere o banco contra o motor (precisa dar 0 diferenças)
python -I tools/breviario/pipeline/check_calendar.py      # confere o calendário (precisa dar 0 não explicadas)
python -I tools/breviario/pipeline/coverage.py            # Etapa 5: relatório de cobertura (docs/breviario/cobertura/)
python -I tools/breviario/pipeline/generate.py --variant pten --start 2026-01-01 --end 2026-12-31
python -I tools/breviario/pipeline/validate_status.py --start 2026-01-01 --end 2026-12-31
```

`check_calendar.py` também compara com duas fontes externas, se estiverem em `build/breviario/external/`
(fora do git; nada disso vai para o app):

- `ordo/2025-2026Ordo.pdf` e `ordo/2026-2027Ordo.pdf`, de https://extraordinaryform.org/ordo/
  (SHA-256 `0082907b…5e3a` e `019b66ba…0b9e5b0a`, baixados em 16/11/2026);
- `missalemeum/`: `git clone --depth 1 https://github.com/mmolenda/missalemeum.git` (MIT; usado o commit
  `d5ba9153`). Roda só o calendário, com `shim/dateutil` no lugar do pacote `python-dateutil`.

Sem elas, as seções F e G são puladas.

Use `--start` e `--end` para um período menor, e `--workers N` para limitar o uso da CPU.

## Arquivos

| Arquivo | Função |
|---|---|
| `config.py` | commit do DO, rubricas, horas, período, caminhos |
| `generate.py` | roda o motor para cada (data, hora) e guarda o HTML comprimido em `build/breviario/cache/` |
| `parse.py` | converte o HTML de uma hora em blocos → linhas → trechos com estilo, sem perda |
| `status.py` | marca cada linha portuguesa: traduzida, latim, mista, inglês ou neutra |
| `build_db.py` | elimina repetições e grava o SQLite (formato em `docs/breviario/formato-do-banco.md`) |
| `verify.py` | remonta cada hora a partir do banco e compara com o motor e com um extrator independente |
| `validate_status.py` | compara as gerações com reserva em latim e em inglês para medir a detecção de lacunas |
| `do_calendar.pl` | (Etapa 4) roda dentro do motor do DO e imprime, por dia, o ofício de Laudes e de Vésperas |
| `kalendarium.py` | (Etapa 4) monta o calendário a partir do motor e do banco e grava as tabelas `day` e `name` |
| `nomes_pt.py` | (Etapa 4) nomes das celebrações em português do Brasil (não revisados) |
| `seasons.py` | (Etapa 4) Páscoa e tempos litúrgicos; referência de `src/breviario/liturgicalCalendar.ts` |
| `ts_seasons.mjs` | (Etapa 4) roda o módulo TypeScript do app para a conferência |
| `check_calendar.py` | (Etapa 4) confere o calendário por oito caminhos (ver `docs/breviario/etapa-04-calendario.md`) |
| `ordo_pdf.py` | (Etapa 4) lê as tabelas dos Ordos em PDF |
| `provenance.py` | (Etapa 5) acha o arquivo e a seção do DO de onde vem cada linha |
| `coverage.py` | (Etapa 5) cobertura do português, lacunas por seção do DO e suspeitas de correspondência |

## Cache

`build/breviario/cache/<variante>/DO_COMMIT` registra o commit usado. Se o commit do DO mudar em `config.py`, o gerador se recusa a misturar: apague a pasta da variante e gere de novo.
