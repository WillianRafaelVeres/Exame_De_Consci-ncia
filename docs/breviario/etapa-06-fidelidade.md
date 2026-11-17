# Etapa 6 — Fidelidade do latim e das rubricas

> Objetivo: conferir, com fontes independentes do Divinum Officium, se o latim e a estrutura das horas seguem o Breviário Romano de 1962 (Rubricas de 1960). Os prováveis erros do motor, encontrados na Etapa 4, devem ser corrigidos ou explicados.
> Data: 16 e 17/11/2026. DO no commit `d6c8066` com 2 patches locais (item 4). Período 2025–2045.

## 1. Resultado

| Critério | Resultado |
|---|---|
| Estrutura de todas as horas x texto oficial das Rubricas de 1960 (AAS 52) | **0 diferenças** em 9 regras, nos 7.670 dias e nas 61.360 horas (item 2) |
| Salmos x Vulgata Clementina | **2.639 de 2.641 linhas iguais**; as 2 restantes só diferem na grafia |
| Cânticos x Vulgata | 172 de 190 iguais. Os 18 restantes são a forma litúrgica: o *Benedicite* sem o refrão "laudate et superexaltate", e 2 pequenas adaptações |
| Leituras e capítulos de Escritura x Vulgata | 5.239 de 5.429 linhas iguais (96,5%), mais 2 iguais em outro capítulo; 105 quase iguais; 80 para conferência humana (item 3) |
| Prováveis erros do motor (Etapa 4) | **Corrigidos** por 2 patches pequenos, com o efeito provado hora a hora (item 4) |
| Comparação com breviário impresso de 1961/62 | **Não feita por máquina**: não achei edição digitalizada e livre. Ficam para conferência manual as amostras do item 5 |

## 2. Estrutura das horas x Rubricas de 1960

Fonte: o **texto oficial latino** do *Codex Rubricarum* (Acta Apostolicae Sedis 52 [1960], PDF do Vaticano). Baixei com autorização e extraí o texto do PDF.

`tools/breviario/pipeline/check_rubrics.py` confere cada dia:

| Regra | Número no Codex | Quantas vezes se aplica (2025–2045) |
|---|---|---|
| R1 Matinas com 9 lições: festas de I e II classe, Tríduo, 1º de janeiro e Finados; nos outros dias, 3 (inclusive todos os domingos) | n. 161–163 | 1.019 dias com 9 lições; 6.651 com 3 |
| R2 Matinas com 3 salmos: só Páscoa, Pentecostes e as suas oitavas | n. 162–163 | 294 dias |
| R3 Te Deum: nas festas e no Sábado de N. Senhora. Nos domingos, menos os do Advento e da Septuagésima a Ramos. Nas férias, só no Natal e no tempo pascal | n. 165–171 | 2.398 dias sem Te Deum |
| R4 Preces: só no ofício do Tempo, nas quartas e sextas do Advento, da Quaresma, da Paixão e das Têmporas de setembro, e nos sábados das Têmporas (Laudes) | n. 260 | 433 Laudes e 366 Vésperas com preces |
| R5 Símbolo Atanasiano: só em Prima da Santíssima Trindade | n. 203 | 21 dias |
| R6 Antífona final de N. Senhora conforme o tempo. Nenhuma no Tríduo nem em Finados (Completas próprias) | Ordinário | 7.588 Completas com antífona, 82 sem |
| R7 As horas não começam com Pater, Ave e Credo | n. 141 | 61.360 horas |
| R8 Não há sufrágio dos santos | — | 61.360 horas |
| R9 Nenhuma lição de Matinas se repete | — | 7.670 Matinas |

**Resultado: 0 diferenças.** Na primeira rodada apareceram 2 padrões. Os dois eram erro **meu** na regra, não do motor:
- o Sábado de N. Senhora tem Te Deum (n. 168);
- Finados tem Completas próprias, que terminam com "Requiéscant in pace".

A regra R9 foi criada nesta etapa. Ela achou um erro do motor que estava escondido, uma lição repetida em três sábados, corrigido no item 4.

A amostra de 40 dias difíceis está em [`fidelidade/amostra-dias-dificeis.md`](fidelidade/amostra-dias-dificeis.md). Ela traz, para cada dia, a festa, as lições, o Te Deum, as preces, as comemorações e a antífona final. Os casos incluem:
- Tríduo, vigílias, Têmporas e Finados;
- transferências e as oitavas;
- Gaudete, a Imaculada num domingo e a vigília omitida.

## 3. Latim bíblico x Vulgata Clementina

Fonte: a Vulgata Clementina da ebible.org (domínio público), baixada com autorização. `tools/breviario/pipeline/check_vulgate.py` compara verso a verso tudo o que o banco traz com referência bíblica: salmos, cânticos, lições e capítulos. A comparação ignora acentos, pontuação, os sinais do canto e as diferenças só de grafia (j/i, æ/e, *tanquam/tamquam*, *intelligo/intellego*, *bracchium/brachium*, *sepulchrum/sepulcrum*…).

| | Linhas | Iguais | Quase iguais | Para conferir |
|---|---|---|---|---|
| Salmos | 2.641 | 2.639 | — | 2, só grafia |
| Cânticos | 190 | 172 | — | 18, forma litúrgica |
| Leituras e capítulos | 5.429 | 5.239 (+2 em outro capítulo) | 105 | 80 |

**Os casos "quase iguais"** são, em geral, adaptações normais do Breviário: o "-que" tirado no começo da leitura ("Locútus est" por "Locutúsque est"), palavras escritas juntas ou separadas, e nomes próprios ("Ionatam/Ionatan").

**Os 80 "para conferir"** misturam três situações:
- **Erros da própria edição eletrônica da Vulgata.** Por exemplo, "Noli amare mendacium" por "arare" (Eclo 7,13), e "hominum" por "hominem" (Gn 6,6). Nesses casos o DO está certo.
- **Trechos que o Breviário corta de propósito.**
- **Alguns casos que podem ser erro do DO.** Por exemplo, "Dóminus possidébit me" em Pr 8,22, onde a Vulgata traz "possedit".

Não corrigi nenhum, porque é preciso um breviário impresso para decidir. A lista completa está em [`fidelidade/vulgata-diferencas.csv`](fidelidade/vulgata-diferencas.csv).

**O que não tem fonte independente:** hinos, antífonas não bíblicas, orações, responsórios, sermões e homilias dos Padres. Para esses textos o DO continua sendo a única fonte digital. Segundo os créditos do DO, ele foi digitado a partir de breviários impressos de 1962 (Desclée e Mame).

## 4. Correções no motor (patches)

Ficam em `tools/breviario/patches/` e são aplicadas por `setup_vendor.sh` sobre o commit fixo do DO. A identidade do motor (commit + patches) fica gravada no cache e no banco (`meta.engine_id`), para nunca misturar gerações.

| Patch | Problema | Regra | Correção |
|---|---|---|---|
| `0001-comemoracao-em-dia-de-i-classe.patch` | Festa de I classe transferida levava a comemoração do santo comum do dia (ex.: Anunciação em 05/04/2027 com S. Vicente Ferrer) | n. 111a: em dia de I classe só comemoração privilegiada | Em dia de I classe, a comemoração de santo abaixo da I classe é omitida |
| `0002-sabado-12-de-janeiro.patch` | Quando 12/01 cai num sábado (2030, 2036 e 2041), o motor fazia o ofício da féria e **repetia a lição 1 como lição 3** | n. 78: sábado com féria de IV classe é de N. Senhora; n. 213: o início da 1ª Epístola aos Coríntios se lê nesse sábado; n. 221a: a lição 2 junta a 2ª e a 3ª da Escritura | Classe da féria de 12/01 igual à dos dias 7 a 11 (1.2). A transferência do início de 1 Cor marcada como "substitui" (~R). O Sábado de N. Senhora recebe até 3 trechos transferidos |

**Prova do efeito.** Comparei, hora a hora, o motor com e sem os patches, em dois níveis:

1. **Calendário, todos os 7.670 dias** (`do_calendar.pl`, em Laudes e Vésperas): só os 7 dias esperados mudaram.
2. **Texto das horas** (`patch_subset.py`): **4.990 horas** geradas de novo com o motor corrigido. São:
   - todas as horas dos dias afetados e dos seus vizinhos;
   - Matinas de **todos** os Sábados de N. Senhora de 2025–2045, onde o patch 0002 poderia ter efeito;
   - 11 a 14 de janeiro de todos os anos;
   - uma amostra aleatória fixa;
   - as 3.838 horas que a geração completa já tinha refeito antes de ser interrompida.

   **Mudaram 48 horas, todas nos 7 dias esperados, e 0 fora deles.** Nos 4 dias da Anunciação, de S. José Operário e de S. João, mudaram de Matinas a Noa; nos três sábados de 12/01, mudaram as 8 horas.

A geração completa com os patches (cerca de 4h30 com 8 processos) foi interrompida duas vezes. Ela deixa o computador lento, por isso ficou para quando a máquina estiver livre; por exemplo, de noite, antes da homologação (Etapa 12). Enquanto isso, as horas que **não podem** ter mudado foram copiadas da geração sem patches, e o banco foi montado a partir desse cache.

**Conferência final, com o banco montado a partir do cache corrigido** (17/11/2026):
- motor x banco (`verify.py`), em 2026, em 2030 e nos dias vizinhos aos 7 dias afetados: **0 diferenças**;
- calendário (`check_calendar.py`): **0 diferenças não explicadas**. As diferenças de 12/01 com o Missalemeum e os 4 dias das regras desapareceram com os patches;
- rubricas (`check_rubrics.py`): **0 diferenças**, inclusive na R9;
- cobertura do português: praticamente igual à da Etapa 5 (66,5% das horas completas; 5,2% das palavras pendentes). A pequena variação vem das lições novas de 12/01.

**Decisão sobre enviar ao DO:** os patches podem ser propostos ao projeto Divinum Officium, mas **só com a sua autorização**, porque isso publica algo em seu nome.

## 5. O que fica para conferência humana

1. **Os 40 dias da amostra** (`amostra-dias-dificeis.md`) com um breviário impresso de 1961/62, se você tiver acesso a um: título, lições, comemorações e antífona final.
2. **As 80 linhas bíblicas** de `vulgata-diferencas.csv`.
3. **As Completas de Finados** (próprias, sem antífona final): segui o DO e o Próprio de 2 de novembro, mas não confirmei num livro impresso.

## 6. Como reproduzir

```bash
tools/breviario/setup_vendor.sh                        # aplica os patches
python -I tools/breviario/pipeline/generate.py         # ~4h30
python -I tools/breviario/pipeline/build_db.py
python -I tools/breviario/pipeline/kalendarium.py
python -I tools/breviario/pipeline/verify.py
python -I tools/breviario/pipeline/check_calendar.py
python -I tools/breviario/pipeline/check_rubrics.py
python -I tools/breviario/pipeline/check_vulgate.py
python -I tools/breviario/pipeline/coverage.py
```

As fontes externas (AAS 52, Vulgata, Ordos e Missalemeum) ficam em `build/breviario/external/`, fora do git. Os endereços e as SHA-256 estão no README do gerador.
