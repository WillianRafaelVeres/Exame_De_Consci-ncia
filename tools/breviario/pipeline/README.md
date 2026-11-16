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
python -I tools/breviario/pipeline/verify.py              # confere o banco contra o motor (precisa dar 0 diferenças)
python -I tools/breviario/pipeline/generate.py --variant pten --start 2026-01-01 --end 2026-12-31
python -I tools/breviario/pipeline/validate_status.py --start 2026-01-01 --end 2026-12-31
```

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

## Cache

`build/breviario/cache/<variante>/DO_COMMIT` registra o commit usado. Se o commit do DO mudar em `config.py`, o gerador se recusa a misturar: apague a pasta da variante e gere de novo.
