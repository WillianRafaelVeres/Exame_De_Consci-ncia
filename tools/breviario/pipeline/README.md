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
| `check_rubrics.py` | (Etapa 6) confere a estrutura de todas as horas com as Rubricas de 1960 |
| `check_vulgate.py` | (Etapa 6) confere salmos, cânticos e leituras com a Vulgata Clementina |
| `diff_cache.py` | (Etapa 6) compara duas gerações do motor, hora a hora |
| `provenance.py` | (Etapa 5) acha o arquivo e a seção do DO de onde vem cada linha |
| `coverage.py` | (Etapa 5) cobertura do português, lacunas por seção do DO e suspeitas de correspondência |

## Correções no motor (Etapa 6)

`tools/breviario/patches/*.patch` são aplicados por `setup_vendor.sh` sobre o commit fixo do DO.
Cada um está explicado em `docs/breviario/etapa-06-fidelidade.md`. A identidade do motor
(`config.ENGINE_ID` = commit + resumo dos patches) fica gravada no cache e no banco (`meta.engine_id`);
mudar um patch exige gerar tudo de novo. Para ver o efeito exato de um patch:

```bash
python -I tools/breviario/pipeline/diff_cache.py build/breviario/cache/ptla_sem_patches build/breviario/cache/ptla
```

## Conferências da Etapa 6

```bash
python -I tools/breviario/pipeline/check_rubrics.py   # estrutura de todas as horas x Rubricas de 1960 (R1–R9)
python -I tools/breviario/pipeline/check_vulgate.py   # latim bíblico x Vulgata Clementina
```

`check_vulgate.py` precisa da Vulgata em `build/breviario/external/vulgata/usfm`
(https://ebible.org/Scriptures/latVUC_usfm.zip, domínio público; SHA-256 `5d73ce34…9b4e6c`).
O texto oficial das Rubricas (AAS 52, 1960) está em https://www.vatican.va/archive/aas/documents/AAS-52-1960-ocr.pdf.

## Tradução e revisão (Etapa 7)

O banco gerado aqui (`breviario.db`) é a cópia fiel do Divinum Officium. O banco que vai para o app é `breviario-app.db`. Ele é gerado por `tools/breviario/traducao/aplicar.py` com:
- o português do DO convertido para a ortografia do Brasil;
- as lacunas preenchidas pelos rascunhos de tradução;
- as revisões humanas.

Veja `tools/breviario/traducao/README.md`.

## Cache

`build/breviario/cache/<variante>/DO_COMMIT` registra a identidade do motor (commit + patches). Se ela mudar, o gerador se recusa a misturar: apague (ou renomeie) a pasta da variante e gere de novo.
