# Etapa 9 — Aba Breviário

> **Objetivo:** criar as telas do Breviário no app, seguindo o visual do Custódia. A tradução não revisada deve aparecer marcada, e os créditos exigidos pela licença devem constar.
> **Data:** 17/11/2026.

## 1. Resultado

| Critério | Resultado |
|---|---|
| Aba Breviário | Nova aba (ícone de livro com cruz), entre Orações e Ajustes. |
| Tela do dia | Traz a data, com setas e "voltar para hoje", e o cartão da celebração: nome em português, título latino, cor litúrgica, classe, tempo e comemorações. Abaixo vêm as 8 horas, com destaque "agora" para a hora que corresponde ao relógio. Quando as Vésperas já são do dia seguinte, a tela mostra "I Vésperas: …". |
| Tela da hora | Mostra o Ofício inteiro, nos modos **Português**, **Bilíngue** (cada linha latina com o português logo abaixo) ou **Latim**. O tamanho da letra vai de 85% a 160%. Rubricas, ℣/℟, Ant. e capitulares saem em vermelho, como no livro. Botões levam à hora anterior e à seguinte, mudando de dia quando preciso. A menção "…Laudes" no fim das Matinas é um link para Laudes. |
| Marca "em revisão" | Toda hora com português não revisado mostra o aviso **"Tradução em revisão. X% desta hora é rascunho de tradução feito por IA, marcado na margem. O texto oficial é o latim."** As linhas de rascunho de IA ganham uma barra na margem. A opção "Destacar rascunhos de tradução" liga e desliga essa barra. |
| Créditos e licenças | Uma tela explica a origem dos textos, o estado da revisão (rascunhos de IA da Claude/Anthropic e trechos aprovados), o domínio público do latim e a licença MIT completa do Divinum Officium, exigida pela licença. Também mostra a versão do conteúdo. |
| Preferências | Modo de leitura, tamanho da letra e destaque dos rascunhos ficam salvos no aparelho. |
| Datas fora do período (antes de 2025 ou depois de 2045) | Aviso com o período coberto e o botão "voltar para hoje". |
| Teste no navegador interno, com o banco real (tamanho de celular, 375 px) | Funcionaram: a tela do dia; Laudes da Imaculada (bilíngue e português); Matinas de S. João da Cruz (20 blocos, 22 linhas de rascunho marcadas); a navegação entre horas; o link para Laudes; a data fora do período; a tela de créditos. Nenhum erro no console. |
| TypeScript | O projeto inteiro compila sem erros. |

## 2. Decisões tomadas nesta etapa

- **Modo inicial: Bilíngue.** O latim é o texto oficial e a tradução está em revisão, então cada linha portuguesa fica junto do latim correspondente. O modo escolhido fica salvo.
- **Só os rascunhos de IA levam marca linha a linha.** A tradução do DO, que é 93% do texto, também não foi revisada, mas marcar tudo tiraria o sentido da marca. Por isso ela é coberta pelo aviso no alto de cada hora.
- **"Configurações" virou "Ajustes" na barra de abas.** Com 6 abas, o rótulo antigo ficava cortado numa tela de 375 px. É a única mudança fora do Breviário; a tela de configurações em si não mudou.
- **A hora inteira é desenhada de uma vez,** sem lista virtualizada. Uma hora tem no máximo uns 20 blocos (Matinas), e assim a rolagem fica previsível.
- **No navegador, o Breviário funciona só em desenvolvimento.** O `expo-sqlite` para web precisa de cabeçalhos especiais, que o `metro.config.js` envia só no servidor de desenvolvimento. Num site publicado, a aba mostraria "disponível no aplicativo para Android e iOS". O app é para celular.

## 3. Arquivos

| Arquivo | |
|---|---|
| `app/(tabs)/breviario.tsx` | tela do dia (a aba) |
| `app/breviario/hora.tsx` | tela de uma hora |
| `app/breviario/creditos.tsx` | textos e créditos |
| `app/breviario/_layout.tsx` | pilha de telas do Breviário |
| `app/(tabs)/_layout.tsx`, `app/_layout.tsx` | registro da aba e das rotas; rótulo "Ajustes" |
| `src/breviario/ui/LineText.tsx` | uma linha com os estilos do livro |
| `src/breviario/ui/OfficeBlock.tsx` | um bloco nos três modos e a marca de rascunho |
| `src/breviario/ui/hooks.ts` | leitura do dia e da hora, com carregamento, erro e período |
| `src/breviario/ui/prefs.ts` | preferências salvas |
| `src/breviario/ui/format.ts`, `colors.ts` | datas, classes e cores em português; cores do texto |
| `src/breviario/database.ts` | abertura no navegador (desenvolvimento) |
| `metro.config.js` | `.wasm` e cabeçalhos COOP/COEP no servidor de desenvolvimento |

## 4. O que falta testar

- **No celular.** Ainda não rodei em Android nem em iOS. No navegador o banco é aberto em memória; no celular ele é copiado do APK na primeira vez (`database.ts`), e esse caminho ainda não foi testado.

  **Para testar:**
  1. Abra o Expo Go no celular. Ele já traz o `expo-sqlite`.
  2. Rode `npm start` **na pasta do worktree**: `.claude/worktrees/breviario`.
  3. Abra a aba Breviário.

  Na primeira abertura, a cópia do banco (16 MB) pode levar alguns segundos.
- **Leitores de tela (acessibilidade).** Botões e links têm rótulos, mas o teste com TalkBack ou VoiceOver fica para a Etapa 12.
