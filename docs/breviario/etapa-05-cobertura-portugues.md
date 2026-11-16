# Etapa 5 — Relatório de cobertura do português

> Objetivo: saber, de forma reproduzível, quanto do Breviário já tem português, onde exatamente estão as lacunas (por arquivo e seção do Divinum Officium, que é como a tradução vai ser feita e devolvida ao DO) e quais textos portugueses podem **não corresponder** ao latim ao lado.
> Data: 16/11/2026. DO no commit `d6c8066`. Rubricas de 1960. Período 2025–2045.

## 1. Resultado

| Critério | Resultado |
|---|---|
| Relatório gerado automaticamente | **Sim.** `python -I tools/breviario/pipeline/coverage.py` (cerca de 15 s) |
| Cobertura por dia e por hora | **Sim.** `build/breviario/coverage/por_hora.csv`, com as 61.360 horas (fica fora do git, 2,3 MB) |
| Resumo por hora, tempo litúrgico e mês | **Sim.** [`cobertura/resumo.md`](cobertura/resumo.md) |
| Lista exata das lacunas | **Sim.** [`cobertura/lacunas.csv`](cobertura/lacunas.csv): 3.540 seções do DO, cada uma com uso no período, primeira data e um exemplo |
| Origem (arquivo e seção do DO) de cada linha pendente | **Sim, 98,3%** (11.625 de 11.828 linhas). O resto são títulos que o próprio motor escreve (150) ou textos não achados nos arquivos (53) |
| Conferência latim x português | **Sim**, por três sinais automáticos: [`cobertura/suspeitas.csv`](cobertura/suspeitas.csv), com 43 casos para revisão humana |
| O app nunca exibe inglês | **Garantido pela Etapa 3.** Onde falta tradução, a coluna portuguesa traz o latim com status `l`/`m`; o app mostra o latim com o aviso "tradução pendente" |

## 2. Números principais

| | |
|---|---|
| Horas sem nenhuma linha pendente | **66,5%** (40.817 de 61.360) |
| Palavras rezadas que ainda estão em latim na coluna portuguesa | **5,2%** (5,1 milhões de 97,5 milhões) |
| Próximos 12 meses (16/11/2026 a 15/11/2027) | 67,0% das horas completas; 5,2% das palavras pendentes |
| Texto distinto pendente | 11.828 linhas, cerca de 223 mil palavras |

Por hora:

| Hora | Horas completas | Palavras pendentes |
|---|---|---|
| Matinas | **0%** | **15,8%** |
| Laudes | 57,6% | 1,6% |
| Prima | 95,6% | 0,1% |
| Terça / Sexta / Noa | 73–74% | 0,8–0,9% |
| Vésperas | 59,4% | 1,8% |
| Completas | **100%** | 0% |

**Por tempo litúrgico:**
- **Quaresma e Paixão** são os piores: só 22–25% das horas completas, porque cada féria tem lições e antífonas próprias.
- **Depois de Pentecostes** é o melhor: 80% das horas completas.

O detalhe por mês está no resumo.

A Etapa 3 falava em "3,7% das linhas". Os 5,2% daqui contam **palavras**, e as lições pendentes são longas; por isso o número é maior.

## 3. Onde estão as lacunas

| Tipo de texto | Palavras pendentes | Seções do DO |
|---|---|---|
| **Lições de Matinas** | **76%** | 1.944 |
| Responsórios | 11% | 697 |
| Antífonas | 7% | 416 |
| Capítulos, versos, orações, hinos, salmos e outros | 6% | 483 |

Dentro das lições:

| Grupo de lições | Palavras pendentes | O que são |
|---|---|---|
| Lições 1–3 | 111 mil | Em geral Escritura; nas férias da Quaresma e de outros tempos, homilia |
| Lições 4–6 | 39 mil | Vidas de santos e sermões |
| Lições 7–9 | 22 mil | Homilias sobre o Evangelho |

**Por pasta do DO:** Tempora (Próprio do Tempo) tem 61% das palavras pendentes, Sancti (Próprio dos Santos) 33% e Commune (Comum) 4%.

**Situação nos arquivos portugueses do DO:**
- Em 3.282 seções, **a seção nem existe** no arquivo português.
- Em 256 seções, a seção existe, mas o texto está em latim.

**Consequência para a Etapa 7:**
- As lições de Escritura podem vir de uma Bíblia em domínio público, como a do Pe. Antônio Pereira de Figueiredo, como previsto na Etapa 1.
- Sermões, homilias e vidas de santos precisam de tradução humana.
- A lista de `lacunas.csv` vem em ordem de prioridade: as seções mais usadas e maiores aparecem primeiro.

## 4. Português que pode não corresponder ao latim

Na Etapa 4 apareceu um problema que a detecção de idioma não pega: textos em português que são **de outro santo**. Por isso esta etapa acrescentou três conferências automáticas. A ideia não é provar que a tradução está certa, mas achar o que precisa de um olho humano primeiro.

1. **Arquivo de outro santo.** Para cada arquivo de santo usado em 2025–2045 (do dia ou comemorado), o nome do arquivo português (`[Name]`, `[Officium]`) é comparado com o santo do dia.
2. **Nome sem correspondente.** Num texto próprio de santo ou do Comum, aparece no português o nome de um santo do calendário sem o nome latino correspondente ao lado. Os pares de nomes vêm da tabela da Etapa 4. Exemplo: "Chrysóstomi" ↔ "Crisóstomo".
3. **Tamanho desproporcional.** Num bloco todo traduzido, o português tem menos de 0,6 vez ou mais de 2,2 vezes as palavras do latim.

Também comparei as referências numéricas (versículos e capítulos) entre o latim e o português: **nenhuma diferença**.

**Casos confirmados ao olhar os textos:**

| Dia | Problema |
|---|---|
| 24/11, S. João da Cruz | O arquivo português é de **S. João Crisóstomo**; a oração em português é a de outro santo |
| 17/04, S. Aniceto | O nome no arquivo português é **Anacleto**, e é inserido na oração do Comum |
| 14/04, Ss. Tibúrcio, Valeriano e Máximo | O arquivo português é de **Ss. Tibúrcio e Susana** (11/08) |
| 24/07, S. Cristina | O nome no arquivo português é **Catarina** |
| 09/05, S. Gregório Nazianzeno | O título português diz "Nazareno" |

**Os outros casos** (detalhes em `suspeitas.csv`):
- **Grafias alternativas:** Hedviges, Fiel de Sigmaringen, Zacarias. São português de Portugal ou formas antigas, não erros de santo.
- **Títulos que ficaram em latim** no arquivo português.
- **Casos ainda abertos:**
  - 4 blocos de oração de S. Pedro e S. Paulo (25/01, 22/02, 29/06 e 30/06) com tamanho muito diferente do latim;
  - o título antigo "Cadeira de S. Pedro em Antioquia" em 22/02.

Tudo isso vai para a fila da revisão humana da Etapa 7.

**Limite importante:** essas conferências pegam erros grosseiros, como texto de outro santo ou nome trocado. Elas **não** pegam uma tradução ruim do texto certo. A revisão humana de 100% do português, decidida na Etapa 1, continua obrigatória.

## 5. Como o app usa isso (para a Etapa 9)

- **Linha em português** (status `t`, ainda não revisado): mostra o português com a marca "em revisão" até a Etapa 7 aprovar.
- **Linha pendente** (`l`, `m` ou `e`): mostra o **latim**, com o aviso "tradução pendente". **Nunca mostra inglês.**
- **Indicador de cobertura:** o app pode calcular a cobertura de cada hora direto da coluna `block.pt_status` e mostrar algo como "Matinas de hoje: 82% em português". Não é preciso uma tabela nova.

## 6. Limitações

- **Origem:** é achada por comparação de texto, sem acentos nem pontuação. Uma linha que aparece em mais de uma seção é atribuída à seção do bloco onde aparece (a mais específica). Por isso a soma das linhas em `lacunas.csv` (12.613) é um pouco maior que o total de linhas distintas (11.828).
- **Linhas sem origem:** 203 linhas pendentes não têm origem no DO. São títulos gerados pelo motor ou textos que o motor altera.
- **Suspeitas:** são heurísticas. Não há garantia de que achem todos os casos de texto trocado.
- **Data no resumo:** `resumo.md` traz a data em que foi gerado. Rodar de novo muda só essa linha, se o banco for o mesmo.

## 7. Como reproduzir

```bash
python -I tools/breviario/pipeline/coverage.py
```

Arquivos novos:
- `tools/breviario/pipeline/provenance.py`: índice das seções do DO e localização de cada linha;
- `tools/breviario/pipeline/coverage.py`: cobertura, lacunas e suspeitas;
- `docs/breviario/cobertura/`: o relatório gerado (`resumo.md`, `lacunas.csv` e `suspeitas.csv`).
