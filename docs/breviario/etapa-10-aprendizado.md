# Etapa 10 — Modo de aprendizado e horas rezadas

> **Objetivo:** atender a dois pedidos do projeto original:
> - "um modo de aprendizado que explique a estrutura do Breviário";
> - "possibilidade de acompanhar as horas já rezadas". Este item deveria ter entrado na Etapa 9 e ficou de fora; entra aqui.
>
> **Data:** 17/11/2026.

## 1. Resultado

| Critério | Resultado |
|---|---|
| Guia "Como rezar o Breviário" | Abre pela bússola na aba. São 8 capítulos que abrem e fecham: o que é o Breviário; as oito horas; como uma hora é montada (Ordinário, Saltério, Próprios e Comum); o ano litúrgico; as cores; classes, comemorações e I Vésperas; os sinais do livro (℣ ℟ Ant. * † ✠ +, rubricas); como usar o app. |
| Modo de aprendizado na hora | Liga-se pelo botão da bússola, no alto de cada hora, ou nas opções de leitura. Ligado, mostra no topo o resumo da hora: o que é, quando se reza e a lista das partes. Antes da primeira ocorrência de cada parte (Início, Invitatório, Hino, Salmos, Lições, Capítulo, Benedictus, Preces, Oração, Martirológio…), aparece uma explicação curta. São 22 tipos de parte explicados. |
| Explicações certas no Ofício real | O teste passou pelas 61.360 horas do banco. Todas as partes obrigatórias foram reconhecidas em todas as horas comuns; ficam de fora o Tríduo e Finados, que têm ofícios próprios. As explicações aparecem 452 mil vezes. 2,7% dos blocos não têm explicação própria: são versículos entre os salmos e as lições, que vêm logo depois de uma parte já explicada. |
| Regras citadas | São as das Rubricas de 1960 conferidas na Etapa 6: 9 ou 3 lições, quando há Te Deum, quando há preces, antífona final de Nossa Senhora, I Vésperas. Também foi conferido no banco que o Martirológio de Prima anuncia o dia seguinte. Quando o livro indica as preces mas elas não se rezam no dia, a explicação diz "omitidas hoje". |
| Primeira visita | Um cartão "Primeira vez no Breviário?" leva ao guia. Ele some quando a pessoa liga o modo de aprendizado ou marca uma hora. |
| Horas rezadas | No fim de cada hora, o botão "Marcar … como rezada" vira "… rezada", e um toque desfaz. Na aba, cada hora rezada mostra ✓ e o cartão do dia mostra uma barra "3 de 8 horas rezadas". Tudo fica só no aparelho; registros com mais de 3 anos são descartados. |
| Teste no navegador interno (tamanho de celular) | Funcionaram: o cartão de primeira visita, o guia (capítulos e o botão que liga o modo), Laudes e Vésperas com o modo ligado, as preces omitidas, a marcação de hora rezada (que continuou depois de recarregar a página) e a barra de progresso. Os dados do teste foram apagados. |
| TypeScript | O projeto inteiro compila sem erros. |

## 2. Arquivos

| Arquivo | |
|---|---|
| `src/breviario/learn.ts` | as explicações de cada parte e o resumo de cada hora; o classificador dos blocos |
| `src/breviario/guide.ts` | o conteúdo do guia |
| `src/breviario/ui/Learn.tsx` | os cartões de resumo e de explicação |
| `src/breviario/ui/progress.ts` | as horas rezadas, salvas no aparelho |
| `src/breviario/ui/prefs.ts` | a preferência `learn` (modo de aprendizado) |
| `app/breviario/guia.tsx` | a tela do guia |
| `app/breviario/hora.tsx`, `app/(tabs)/breviario.tsx` | o modo de aprendizado, a marcação, os ✓ e a barra de progresso |
| `tools/breviario/app/testar_aprendizado.mjs` | o teste do classificador em todas as horas |

## 3. Pendências

- **Revisão dos textos explicativos.** Foram escritos por mim, com base nas Rubricas de 1960 e no próprio banco, mas ainda não passaram por revisão humana. Vale incluir na revisão: guia e explicações somam cerca de 2 mil palavras.
- **Teste no celular**, como nas Etapas 8 e 9.

## 4. Como reproduzir

```bash
node tools/breviario/app/testar_aprendizado.mjs
npx tsc --noEmit
```
