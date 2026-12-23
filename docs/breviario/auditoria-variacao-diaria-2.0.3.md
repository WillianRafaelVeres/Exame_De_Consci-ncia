# As Horas mudam a cada dia? (versão 2.0.3)

**Sim, os textos das Horas mudam a cada dia.** Conferimos todos os dias de 2025 a 2045 com o mesmo código do app. Matinas, Laudes, Prima, Terça, Sexta e Noa nunca saem iguais em dois dias seguidos.

**Mas havia um defeito que podia mostrar o dia errado.** Se o app ficasse aberto em segundo plano, ele podia continuar no dia anterior:

- uma Hora deixada aberta à noite reaparecia na manhã seguinte, ainda com a data de ontem;
- um dia escolhido pelas setas continuava escolhido nos dias seguintes.

Os dois casos foram corrigidos. Não dá para saber se foi isso que você viu. A outra explicação possível está logo abaixo.

## Por que pode parecer tudo igual agora

- **As Completas do Natal são iguais por 11 noites**, de 24 de dezembro a 3 de janeiro. É assim no Ofício de 1962. À noite, o atalho do Início abre justamente as Completas.
- **Nos dias 29, 30 e 31 de dezembro as Laudes quase não mudam.** Só muda a comemoração de um santo, no fim. As Vésperas dos dias 29 e 30 são iguais.
- **O começo e o fim de cada Hora são sempre os mesmos.** Quem olha só o início da tela vê o mesmo texto.

## O que muda e o que se repete

| Hora | Muda quase todo dia | Repete, e está certo |
|---|---|---|
| Matinas | Leituras (todo dia), salmos, oração | Abertura e conclusão |
| Laudes | Salmos, antífonas, antífona do Benedictus, oração | Abertura, cântico de Zacarias |
| Prima | Martirológio (todo dia), salmos | Hino e oração; a leitura breve muda com o tempo litúrgico |
| Terça, Sexta e Noa | Salmos, antífonas, oração | Um hino para cada Hora |
| Vésperas | Salmos, antífona do Magnificat, oração | Abertura, cântico de Maria |
| Completas | Só os salmos e as antífonas deles | Hino, capítulo, cântico de Simeão e oração |

Os salmos seguem os dias da semana, então os de uma segunda-feira comum voltam na segunda seguinte. A antífona final de Nossa Senhora, nas Completas, muda poucas vezes por ano. A oração do domingo costuma se repetir nos dias comuns daquela semana.

## Confira no celular

Use as setas de data em **Horas do dia**.

1. **Laudes, 11 e 12 de janeiro de 2027:** o primeiro salmo muda do 46 para o 95.
2. **Completas, 11 e 12 de janeiro de 2027:** o primeiro salmo muda do 6 para o 11.
3. **Terça, 28 e 29 de dezembro de 2026:** o primeiro salmo muda do 26 para o 39.
4. **Matinas, 29 e 30 de dezembro de 2026:** a Leitura 1 muda de Romanos 1 para Romanos 2.
5. **Completas, 25 e 26 de dezembro de 2026:** são iguais, e está certo.

Para conferir a correção: à noite, abra as Completas, volte à tela inicial do celular sem fechar o app e abra-o de novo na manhã seguinte. Ele deve mostrar **Horas do dia** na data nova. Uma pausa de menos de duas horas não tira você da oração, mesmo depois da meia-noite.

## O que muda entre os dois calendários

A opção em Ajustes troca **só o quadro com o nome do dia, a cor e o grau da festa**. O texto das Horas é sempre o de 1962, nas duas opções. Por isso o quadro e o texto podem falar de festas diferentes. Em 3 de janeiro de 2027, por exemplo, o calendário atual mostra a Epifania, e o Ofício é o do Santíssimo Nome de Jesus.

O calendário atual vai de 29/11/2026 a 27/11/2027. Nesse período, 16 dias ainda aparecem como "Celebração não confirmada", entre eles 29, 30 e 31 de dezembro. Os textos das Horas vão até 31/12/2045. Fora desses períodos o app avisa e não mostra o texto de outro dia.

---

## Apêndice: números

**Hora inteira igual à do dia seguinte** (7.669 pares de dias, 2025 a 2045; só o texto rezado, sem os títulos das seções):

| Hora | Pares iguais |
|---|---|
| Matinas, Laudes, Prima, Terça, Sexta, Noa | 0 |
| Vésperas | 13 (sempre 29 e 30 de dezembro) |
| Completas | 1.067 (13,9%) |

**Quanto cada parte muda de um dia para o outro** (29/11/2026 a 27/11/2027):

| Hora | Salmos | Antífonas dos salmos | Hino | Oração | Outra parte |
|---|---|---|---|---|---|
| Matinas | 95,9% | 89,0% | 76,8% | 90,1% | Leituras 100% |
| Laudes | 89,0% | 87,1% | 79,9% | 90,9% | Antífona do Benedictus 96,7% |
| Prima | 95,3% | 81,6% | 1,1% | 1,7% | Martirológio 100% |
| Terça | 94,2% | 81,6% | 1,7% | 90,4% | Capítulo e versículo 78,9% |
| Sexta | 94,2% | 81,6% | 1,1% | 90,4% | Capítulo e versículo 78,7% |
| Noa | 94,2% | 81,6% | 1,1% | 90,4% | Capítulo e versículo 78,7% |
| Vésperas | 92,3% | 82,6% | 71,3% | 75,2% | Antífona do Magnificat 98,3% |
| Completas | 85,3% | 76,1% | 1,1% | 1,1% | Antífona final 2,2% |

Para repetir a conferência: `node tools/breviario/app/auditar_variacao_diaria.mjs`. A virada do dia tem os testes `day-rollover.test.mjs` e `testar_virada_web.mjs`, na mesma pasta.
