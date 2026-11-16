# Etapa 4 — Calendário de 1962

> Objetivo: gravar, para cada dia de 2025 a 2045, o que se celebra: festa, classe, cor, comemorações e Vésperas (inclusive as Primeiras Vésperas), exatamente como o motor do DO decidiu. Criar o módulo TypeScript da Páscoa e dos tempos litúrgicos. Comparar com fontes independentes e documentar cada diferença.
> Data: 16/11/2026. DO no commit `d6c8066`. Rubricas de 1960. Grafia dos nomes: português do Brasil (decisão do usuário).

## 1. Resultado

| Critério | Resultado |
|---|---|
| Calendário gravado para todos os dias | **Sim.** 7.670 dias (2025–2045) nas tabelas `day` e `name` do banco |
| Igual ao que o app vai exibir | **Sim.** Em todos os 7.670 dias, a festa e a classe que o motor decide para Laudes e para Vésperas são as mesmas do cabeçalho das horas gravadas na Etapa 3 |
| Nomes das celebrações em português | **Sim**, 914 de 914 títulos (pt-BR, **não revisados**) |
| Módulo TypeScript (Páscoa e tempos) | **Sim**: `src/breviario/liturgicalCalendar.ts`. Igual à implementação de referência em todos os 7.670 dias; passa no `tsc --strict` |
| Comparação com um Ordo independente | **Sim**, 728 dias (30/11/2025 a 27/11/2027): **toda diferença está explicada** (item 4) |
| Comparação com outro calendário independente | **Sim**, Missalemeum, nos 21 anos: **toda diferença está explicada** (item 4) |
| Diferenças não explicadas | **0** |

Saldo: o calendário do motor está certo em quase tudo. Encontrei **2 tipos de provável erro do DO** (7 dias em 21 anos, item 5), que ficam registrados para a Etapa 6. E encontrei **um problema sério na tradução portuguesa do DO** que não é do calendário (item 6).

## 2. O que foi feito

```
motor do DO (do_calendar.pl) ──► por dia: ofício de Laudes e de Vésperas, classe, cor, semana
banco da Etapa 3             ──► título exibido e comemorações que aparecem no texto das horas
nomes_pt.py                  ──► nome em português
seasons.py / .ts             ──► tempo litúrgico
                              └─► tabelas day + name (formato em docs/breviario/formato-do-banco.md)
```

- **`do_calendar.pl`** roda **dentro** do motor do DO, com as mesmas funções que montam cada hora (`precedence`), e imprime o resultado de cada dia. O motor não foi alterado: o arquivo é copiado para `vendor/` (fora do git) na hora de rodar. Os 21 anos levam cerca de 1,5 minuto.
- **Comemorações:** saem do **texto** de Laudes e Vésperas ("Commemoratio …"), e não do cabeçalho. Assim o calendário mostra exatamente o que a pessoa vai rezar. O cabeçalho do DO às vezes cita outra coisa: em 07/12/2026 ele diz "Feria III" nas Vésperas, mas o texto comemora a "Feria II", que é o certo.
- **Cor:** o DO usa uma cor de fonte por tipo de festa. Converti essas cores para as cores litúrgicas: preto e azul → branco, roxo → violeta, rosa → rósea, cinza → preto. Conferi as cores contra o Missalemeum e o Ordo (item 4).
- **Primeiras Vésperas:** 1.249 dias têm Vésperas do dia seguinte (`vespers_kind = first`).
- **Nomes em português do Brasil:**
  - 570 títulos do Tempo (férias, domingos, oitavas, Têmporas) são traduzidos por fórmulas. Exemplo: "Feria II infra Hebdomadam I Adventus" → "Segunda-feira da 1ª semana do Advento".
  - 344 títulos de santos e festas vêm de uma tabela escrita à mão.
  - Os títulos de santos portugueses do DO **não foram usados**, por terem erros (item 6) e estarem na grafia de Portugal.
  - Tudo entra como **não revisado**, para a Etapa 7.
- **Tamanho:** o calendário acrescenta 1,1 MB ao banco (0,19 MB comprimido). Total: 16,1 MB, ou 4,2 MB comprimido.

**Números (2025–2045):**

| | |
|---|---|
| Classes | I: 1.108 · II: 1.621 · III: 3.429 · IV: 1.512 dias |
| Cores | branco 3.643 · violeta 1.481 · verde 1.343 · vermelho 1.119 · rósea 42 · preto 42 |
| Comemorações em Laudes | nenhuma: 5.303 · uma: 2.270 · duas: 97 dias |

A cor rósea aparece só nos domingos Gaudete e Lætare. O preto aparece só na Sexta-feira Santa e em Finados.

## 3. Módulo TypeScript

`src/breviario/liturgicalCalendar.ts`, sem dependências:
- `easterSunday(ano)` e `firstAdventSunday(ano)`;
- `liturgicalSeason(data)`, que dá um dos 9 tempos das Rubricas de 1960, n. 71–77;
- `SEASON_NAMES` (latim e pt-BR) e `addDays(data, n)`.

As datas são strings `AAAA-MM-DD`, sem fuso horário. Assim não há erro de um dia por causa do horário do celular.

A Páscoa usa uma fórmula diferente da do DO (Meeus em vez de Date::Easter), para que uma confira a outra. O módulo ainda não é usado por nenhuma tela; isso fica para a Etapa 9.

## 4. Conferências (`tools/breviario/pipeline/check_calendar.py`)

| | Conferência | Resultado |
|---|---|---|
| A | Motor x cabeçalhos do banco, Laudes e Vésperas | 7.670 dias, **0 diferenças** |
| B | Páscoa: fórmula Meeus x módulo TypeScript x motor do DO x tabela publicada | 21 anos, **0 diferenças** |
| C | Tempos: Python x TypeScript | 7.670 dias, **0 diferenças** |
| D | Datas das festas pelas regras das Rubricas (ver lista abaixo) | 693 datas, **0 diferenças** |
| E | Regras das Rubricas (ver lista abaixo) | 4 dias fora da regra: **erros do DO** (item 5) |
| F | Missalemeum, um calendário de 1962 feito de forma independente, código aberto | 7.662 dias iguais; 8 diferentes, **todas explicadas** |
| G | Ordos de 1962 (extraordinaryform.org) | 728 dias: 596 iguais, 129 diferenças só da Missa, 3 explicadas |
| H | Tabela `day` gravada x calendário calculado | 7.670 dias, **0 diferenças** |

**O que a conferência D verifica:**
- **Festas e domingos ligados à Páscoa e ao Advento:** Septuagésima até a Trindade, Corpus Christi, Sagrado Coração e o 1º domingo do Advento.
- **Domingos com regra própria:** Santíssimo Nome, Sagrada Família e Cristo Rei.
- **Solenidades de data fixa:** Natal, Epifania, Assunção, Todos os Santos e Imaculada.
- **Transferências pelas Rubricas:**
  - Anunciação e São José, quando caem na Semana Santa ou na oitava da Páscoa (RG 96, 96a e 98);
  - Finados no domingo (RG 96b);
  - São João Batista e São Pedro e São Paulo, quando coincidem com o Sagrado Coração ou com Corpus Christi;
  - Purificação num domingo da Septuagésima (RG 91).

**O que a conferência E verifica:**
- domingos de I ou II classe;
- classe das férias do Advento (II de 17 a 23/12), da Quaresma e das Têmporas;
- oitavas da Páscoa e de Pentecostes em I classe;
- Sábado de Nossa Senhora só em sábado;
- número de comemorações (RG 111), sem contar a comemoração inseparável de São Paulo (RG 110);
- só comemoração privilegiada em dia de I classe (RG 109 e 111a).

**Diferenças com o Missalemeum (8), todas analisadas com o texto das Rubricas Gerais de 1960:**

| Data | DO | Missalemeum | Quem está certo |
|---|---|---|---|
| 23/06/2033 e 23/06/2044 | féria | Vigília de S. João Batista | **DO.** S. João é transferido por causa do Sagrado Coração, e a vigília de festa transferida é omitida (RG 33) |
| 02/04/2035 e 03/04/2035 | Anunciação, depois S. José | S. José, depois Anunciação | **DO.** A Anunciação transferida depois da Páscoa vai para a segunda-feira depois da Pascoela (RG 96a) |
| 27/02/2044 | Sábado de Nossa Senhora | féria | **DO.** Sábado com féria de IV classe é de Nossa Senhora (RG 78) |
| 12/01/2030, 12/01/2036 e 12/01/2041 | féria "Die Duodecima Januarii" | Sábado de Nossa Senhora | **Provavelmente o Missalemeum** (item 5) |

Os outros dias só diferem no nome do arquivo (por exemplo, `Sancti/12-24s` x `sancti:12-24`) ou nas férias de IV classe, que o Missalemeum marca de forma genérica. Também não há diferença de classe. A única diferença de cor é do Domingo de Ramos: o Missal usa vermelho na procissão e violeta na Missa; o Ofício é violeta.

**Diferenças com o Ordo:**
- **127 dias de IV classe:** o Ordo traz a Missa escolhida para o dia (Missa de Requiem ou do santo comemorado). O Ofício continua o da féria ou o do Sábado de Nossa Senhora, então não há conflito.
- **Domingo de Ramos (2 dias):** o Ordo marca vermelho, a cor da procissão.
- **12 e 13/12/2026:** é **erro do Ordo**. Ele põe rósea no sábado e violeta no domingo Gaudete; as cores estão trocadas.
- **09/08/2027:** o DO tem a Vigília de S. Lourenço (III classe); o Ordo traz a Missa de S. Romano (IV classe). **O DO está certo**: a vigília de III classe prevalece sobre um dia de IV classe (RG 32).

O Ordo é da Missa. Por isso a identidade de cada festa foi conferida pelo Missalemeum (21 anos); do Ordo uso só a classe e a cor.

## 5. Prováveis erros do DO (para a Etapa 6)

1. **Sábado 12 de janeiro (2030, 2036 e 2041).**
   - O DO faz o ofício da féria, com a Escritura do domingo impedido.
   - Pelas Rubricas de 1960, sábado com féria de IV classe é de Nossa Senhora (RG 78), e o ofício de um domingo impedido não é antecipado (RG 14).
   - O DO acerta nos outros sábados de 2 a 11 de janeiro. Parece uma regra antiga que ficou só para o dia 12.
2. **Festa de I classe transferida com uma comemoração comum.** Acontece em 05/04/2027, 05/04/2032, 03/05/2038 e 25/06/2038.
   - Exemplo: em 05/04/2027 a Anunciação transferida leva a comemoração de S. Vicente Ferrer.
   - Em dia de I classe só se admite comemoração privilegiada (RG 111a).
   - O efeito é uma comemoração a mais em Laudes e Vésperas.

Nada disso foi corrigido nesta etapa, porque o banco deve continuar igual ao motor. A decisão é da Etapa 6: corrigir aqui ou mandar a correção para o DO e regenerar.

## 6. Achado importante: textos portugueses do DO trocados de santo

Ao montar os nomes, comparei os títulos portugueses do DO com os latinos e encontrei arquivos portugueses que são **de outro santo**:

- **24/11 (S. João da Cruz):** o arquivo português `Sancti/11-24` é de **S. João Crisóstomo**. Na coluna portuguesa das Laudes aparece a oração de S. João Crisóstomo ao lado da oração latina de S. João da Cruz. A detecção da Etapa 3 marca essa linha como "traduzida", porque ela está de fato em português, só que é o texto errado.
- **17/04 (S. Aniceto):** o título português diz **S. Anacleto**.
- **30/01 (S. Martina, virgem):** o título português diz **"Viúva"**.

**Consequência:** "está em português" não quer dizer "é a tradução certa". A Etapa 5 precisa de uma conferência de **correspondência** entre latim e português, como nomes próprios, referências e tamanho do texto. E a revisão humana da Etapa 7 continua obrigatória para 100% do texto. Isso reforça o que a Etapa 1 decidiu.

## 7. Fontes externas (só para conferência, fora do git, não vão para o app)

- **Ordos 2025-26 e 2026-27** de extraordinaryform.org (PDFs gratuitos), baixados com autorização do usuário em 16/11/2026. As SHA-256 estão em `tools/breviario/pipeline/README.md`. Os dois seguem o Missal de 1962 com a revisão opcional *Cum Sanctissima* (2020), que só afeta a Missa.
- **Missalemeum** (licença MIT), commit `d5ba9153`. Li o código do calendário antes de rodar. Rodei só o calendário, sem instalar pacotes: um substituto mínimo do `dateutil.easter` fica em `tools/breviario/pipeline/shim/`.
- **Rubricas Gerais de 1960:** a tradução inglesa incluída no próprio DO (`web/www/horas/Help/Rubrics/General Rubrics.html`). A conferência com o texto latino oficial fica para a Etapa 6.

## 8. Limitações

- O calendário é o **geral** de 1962. Calendários próprios (do Brasil, de dioceses ou de ordens religiosas) não estão incluídos.
- Os nomes em português **não estão revisados**.
- A comparação com o Ordo cobre dois anos litúrgicos; os outros anos foram conferidos pelas regras (D, E) e pelo Missalemeum (F).

## 9. Como reproduzir

```bash
python -I tools/breviario/pipeline/kalendarium.py        # grava day e name no banco (~1,5 min)
python -I tools/breviario/pipeline/check_calendar.py     # precisa terminar com "0 diferenças não explicadas"
```
