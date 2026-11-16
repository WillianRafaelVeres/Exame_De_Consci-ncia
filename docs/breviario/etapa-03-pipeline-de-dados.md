# Etapa 3 — Gerador do banco de dados

> Objetivo: gerar, uma única vez e offline, todas as 8 horas de 2025 a 2045 (rubricas de 1960) e guardá-las num banco SQLite compacto, sem nenhuma perda em relação ao motor do Divinum Officium. Cada linha portuguesa recebe um status de tradução.
> Data: 16/11/2026. DO no commit `d6c8066`. Versão: `Rubrics 1960 - 1960`.

## 1. Resultado

| Critério | Resultado |
|---|---|
| Todas as horas de 2025 a 2045 geradas | **Sim.** 7.670 dias × 8 horas = **61.360 horas, 0 erros** (277,6 min com 8 processos) |
| Banco SQLite montado | **Sim.** `build/breviario/breviario.db`: **14,3 MB**, ou **4,0 MB comprimido** |
| Banco igual ao motor, sem perda | **Sim.** As 61.360 horas foram remontadas a partir do banco e comparadas com o motor: **0 diferenças** (estrutura, estilos e texto) |
| Conferência com um extrator independente | **Sim**, na mesma verificação: o texto puro de cada bloco bate com o extrator da Etapa 2 |
| Status de tradução por linha | **Sim**: traduzido, latim, misto, inglês, neutro (`docs/breviario/formato-do-banco.md`) |
| Detecção de lacunas de tradução validada | **Sim**, no ano de 2026 inteiro: **100%** das lacunas detectadas (15.739 de 15.739) |
| Inglês exibido no lugar do português | **Nunca.** A geração usa o latim como reserva; inglês colado em arquivos portugueses seria marcado como `e` (não houve nenhum caso) |
| Formato documentado para o app | **Sim**: `docs/breviario/formato-do-banco.md` |

## 2. Como funciona

```
motor do DO (Perl) ──► HTML de cada hora (cache .gz) ──► análise (blocos, linhas, estilos)
   ──► status da tradução ──► eliminação de repetições ──► SQLite ──► verificação contra o motor
```

- **`generate.py`** roda o motor para cada data e hora, com latim à esquerda, português à direita e latim como idioma de reserva. Guarda o HTML comprimido. É retomável: o que já foi gerado não é refeito.
- **`parse.py`** transforma o HTML em blocos (as linhas da tabela do site), linhas e trechos com estilo (vermelho, itálico, capitular, ✠…), sem perder nada.
- **`status.py`** marca cada linha portuguesa (item 5).
- **`build_db.py`** guarda cada linha, bloco, hora e cabeçalho **uma única vez**. As 61.360 horas usam só 17.990 horas distintas, 15.410 blocos e 59.496 linhas.
- **`verify.py`** remonta cada hora a partir do banco e compara com o motor e com o extrator independente.
- **`validate_status.py`** compara a geração com reserva em latim e a com reserva em inglês, para medir a detecção de lacunas.

O passo a passo está em `tools/breviario/pipeline/README.md`.

## 3. Números

| | |
|---|---|
| Horas geradas | 61.360 (0 erros, 0 avisos do motor) |
| Tempo de geração | 277,6 min (8 processos); montagem do banco 18,9 min; verificação ~60 min |
| Cache de HTML (só no computador de build) | `build/breviario/cache/`, ignorado pelo git |
| Banco | 14,3 MB (4,0 MB comprimido) |
| Linhas distintas / blocos / horas distintas / cabeçalhos | 59.496 / 15.410 / 17.990 / 4.059 |

O tamanho cabe no app. A forma de entregar (dentro do pacote ou baixado na primeira abertura) fica para a Etapa 8.

## 4. Quanto falta traduzir

Contagem sobre o **texto distinto** (cada linha contada uma vez):

| | Linhas | Palavras |
|---|---|---|
| Português (traduzido, ainda não revisado) | 20.860 | 323.011 (59%) |
| **Pendente** (latim ou misto na coluna portuguesa) | 11.828 | **222.811 (41%)** |
| Neutro (números, referências, "Amen") | 1.527 | — |

**92% do que falta está em Matinas** (lições, homilias e responsórios próprios de cada dia). As demais horas estão quase completas:

| Hora | Horas com alguma linha pendente | Média de linhas pendentes por hora |
|---|---|---|
| Matinas | 100% | 12,0% |
| Laudes | 42% | 1,4% |
| Prima | 4% | 0,1% |
| Terça / Sexta / Noa | 26–27% | 0,5% |
| Vésperas | 41% | 1,4% |
| Completas | 0% | 0% |

Nas horas fora de Matinas, o que falta são principalmente antífonas e títulos de comemorações (por exemplo, "Comemoração: Feria III infra Hebdomadam II Adventus"). Somando tudo o que é rezado ao longo dos 21 anos, 3,7% das linhas aparecem sem tradução.

**Isso confirma o que a Etapa 1 previu:** o português do DO não é completo. Completar Matinas é o maior trabalho das Etapas 6 e 7.

## 5. Status da tradução: como é marcado e validado

| Código | Quando |
|---|---|
| `t` | texto em português (ainda **não revisado**, como decidido na Etapa 1) |
| `l` | a linha portuguesa é igual a uma linha latina do mesmo bloco, ou é latim do acervo do DO |
| `m` | mista: rótulo português com conteúdo latino. Inclui 4 palavras latinas seguidas, igualdade com o latim ignorando acentos (e "aleluia"), ou "Comemoração: …" seguido do fim de uma linha latina |
| `e` | texto inglês do acervo do DO colado num arquivo português |
| `n` | neutro: números, referências bíblicas, "Te Deum", "Deus", "Amen" |

**Validação (ano de 2026 inteiro).** Gerei 2026 também com o inglês como reserva, que é o que o site mostra. Toda linha portuguesa que muda entre as duas gerações veio da reserva, ou seja, não tem tradução. O classificador precisa marcá-la como pendente.

| | |
|---|---|
| Linhas da reserva (sem tradução) | 15.739 |
| Detectadas como pendentes | **15.739 (100%)** |
| Pendentes que não mudam entre as gerações | 49, todas latim de verdade no arquivo português (títulos de férias e de santos em comemorações, "Ante medium", o título de um breve papal) |

Na primeira validação a detecção ficou em 99,975%. Escaparam 4 linhas: "Ant. Veníte, adorémus, aleluia." e "Comemoração: S. Chrysogoni Martyris". Também havia falsos alarmes: "2. Tim 4:7-8" e "Amen.". Corrigi as regras e repeti a validação. Tentei uma regra por proporção de palavras latinas, mas descartei porque marcava traduções boas ("Salve, raiz, salve, porta", "Salmo 118") como pendentes.

**Nenhuma linha `e`** foi encontrada em 2025–2045 neste commit do DO. O detector continua no pipeline, para o caso de um commit futuro trazer inglês colado.

## 6. Desvios em relação ao plano

- **Origem por arquivo/seção do DO:** não sai do HTML do motor. Ficou para a Etapa 5, por um índice estático dos arquivos do DO, sem modificar o motor.
- **Origem do idioma de cada linha:** em vez de alterar o motor, uso a comparação entre as gerações com reserva em latim e em inglês (item 5). O motor fica intocado, o que facilita atualizar o DO depois.
- **Status por linha, não por segmento:** os casos mistos dentro de uma mesma linha são raros (189 linhas distintas) e entram como `m`, ou seja, pendentes.

## 7. Limitações e pendências (para as próximas etapas)

- O **cabeçalho** (nome da festa, classe, comemorações) vem só em latim, como no site. O nome em português e a cor litúrgica explícita ficam para a **Etapa 4**.
- Algumas linhas portuguesas usam "Amen." em vez de "Amém.". A uniformização fica para a revisão (**Etapa 7**).
- Todo o português continua **não revisado** (Etapa 1). O status `t` só diz que a linha está em português, não que está certa.
- A comparação visual com o site divinumofficium.com continua **não feita**, porque o site bloqueia acesso automático. As URLs para conferência manual estão no relatório da Etapa 2.
- A validação da detecção foi feita em 2026 (um ano completo, com todos os tempos litúrgicos). Os outros anos usam as mesmas regras e o mesmo acervo.

## 8. Como reproduzir

```bash
tools/breviario/setup_vendor.sh
python -I tools/breviario/pipeline/generate.py                 # ~4h30 com 8 processos
python -I tools/breviario/pipeline/build_db.py
python -I tools/breviario/pipeline/verify.py                   # precisa dar 0 diferenças
python -I tools/breviario/pipeline/generate.py --variant pten --start 2026-01-01 --end 2026-12-31
python -I tools/breviario/pipeline/validate_status.py --start 2026-01-01 --end 2026-12-31
```

Nada desta etapa entra no app ainda. O banco é gerado fora do git (`build/`), e o app só vai lê-lo a partir da Etapa 8.
