# Camada de tradução do Breviário (Etapa 7)

O banco do motor (`build/breviario/breviario.db`, Etapas 3 a 6) é a cópia fiel do Divinum Officium e é conferido contra ele. A tradução do Custódia **não altera** esse banco. `aplicar.py` gera um segundo banco, `build/breviario/breviario-app.db`, que é o que vai para o app.

| Status (`block.pt_status`) | Significado | O app mostra |
|---|---|---|
| `t` | tradução do DO convertida para a ortografia do Brasil, **não revisada** | o português, com a marca "em revisão" |
| `r` | **rascunho de tradução feito por IA**, não revisado | o português, com a marca "em revisão" (e "tradução provisória") |
| `a` | revisado e aprovado por um revisor humano | o português |
| `l`, `m`, `e` | lacuna: não há tradução | o latim, com o aviso "tradução pendente" |
| `n` | neutro (números, referências) | o texto |

## Arquivos

| Arquivo | Para quê |
|---|---|
| `guia-de-estilo.md` | regras da tradução: tratamento, fórmulas fixas, nomes, sinais do canto |
| `comum.py` | chave de cada linha (o corpo sem o rótulo, NFC, j → i), leitura dos dados |
| `fila.py` | monta a fila das lacunas em lotes com contexto (`build/breviario/traducao/lotes/`) |
| `validar.py` | confere a saída de um lote e, com `--incorporar`, grava em `dados/rascunhos/` |
| `ortografia.py` | conversão para a ortografia do Brasil; o relatório de todas as trocas fica em `docs/breviario/traducao/ortografia-alteracoes.csv` |
| `aplicar.py` | gera `breviario-app.db` |
| `conferir.py` | confere `breviario-app.db` contra `breviario.db`: só a coluna portuguesa mudou, e cada mudança tem origem |
| `revisao/servidor.py` e `revisao/pagina.html` | página local de revisão |
| `dados/rascunhos/lote-NNN.jsonl` | os rascunhos: `chave` (latim), `pt`, `lote`, `autor`, `data` e `nota` (dúvida do tradutor) |
| `dados/revisao.jsonl` | as decisões da revisão, uma por linha, só acrescentadas: `par`, `acao` (aprovar, corrigir, comentar ou desfazer), `original`, `latim`, `novo`, `comentario`, `revisor`, `data`, `onde` |
| `dados/retraduzir.tsv` | latim cujo português do DO é de outro santo (vira lacuna e recebe tradução nova) |
| `dados/ortografia-ptbr.tsv` | lista revisada de palavras de Portugal → Brasil |

## Fluxo

```bash
python -I tools/breviario/traducao/fila.py                  # lotes das lacunas que ainda não têm rascunho
# tradução de cada lote -> build/breviario/traducao/saidas/lote-NNN.json (+ .notas.json)
python -I tools/breviario/traducao/validar.py NNN --incorporar
python -I tools/breviario/traducao/aplicar.py
python -I tools/breviario/traducao/conferir.py
```

## Revisão

```bash
python -I tools/breviario/traducao/revisao/servidor.py
```

Abra http://127.0.0.1:8765. Escolha a data e a hora: a página mostra a hora como ela será rezada, com latim e português lado a lado. Em cada linha que ainda não foi revisada:
- **Aprovar:** o texto está certo.
- **Corrigir:** edite o texto e salve. A correção vale como aprovação.
- **Comentar:** registre uma dúvida, sem aprovar.
- **Desfazer:** volta a linha para a fila.

As linhas de rascunho mostram as dúvidas que o tradutor anotou.

A aprovação vale para o par (latim, português). O mesmo texto em outros dias já aparece aprovado, e o contador no alto mostra quantos textos distintos faltam.

**Como as revisões chegam ao app:**
1. Rode `aplicar.py` de novo.
2. Faça o commit de `dados/revisao.jsonl`.

Se um texto mudar depois de aprovado, a aprovação deixa de valer e o texto volta à fila. Isso acontece, por exemplo, com uma nova versão do DO.

Com `--rede`, a página também abre no celular, no mesmo Wi-Fi. Use só em rede de confiança, porque a página não tem senha.
