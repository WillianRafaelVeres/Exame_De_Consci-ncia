# Roteiro de teste no celular (Etapa 12)

Leva cerca de 15 minutos. Anote o que não funcionar, ou mande um print.

## Como abrir

1. No computador, abra um terminal **na pasta do worktree** e rode:
   ```bash
   cd C:\Users\solan\Documents\GitHub\Exame_De_Consci-ncia\.claude\worktrees\breviario
   ```
   ```bash
   npm start
   ```
2. No celular, abra o **Expo Go** e leia o QR code.
3. Na **primeira** abertura da aba Breviário, o banco de 16 MB é copiado para o celular. Isso pode levar alguns segundos.

## O que conferir

| # | Teste | Esperado |
|---|---|---|
| 1 | Abrir a aba **Breviário** | Data de hoje, a festa do dia com cor e classe, as 8 horas e o destaque "agora" |
| 2 | As 6 abas na barra de baixo | Nenhum rótulo cortado, inclusive "Ajustes" |
| 3 | Setas de data e "Toque para voltar a hoje" | Trocam o dia e voltam para hoje |
| 4 | Abrir **Laudes** | Texto completo, rubricas em vermelho, ℣/℟, aviso "Tradução em revisão" |
| 5 | Botão **T**: Português / Bilíngue / Latim | Os três modos trocam o texto; A− e A+ mudam o tamanho |
| 6 | Abrir **Matinas** de um dia de festa | Lições inteiras; a rolagem até o fim não trava; as linhas de rascunho têm barra na margem |
| 7 | Botão da **bússola** (modo de aprendizado) | Cartão azul com o resumo da hora; explicação antes de cada parte |
| 8 | **Marcar como rezada** no fim da hora | O botão fica dourado; ao voltar, a hora tem ✓ e a barra "1 de 8" |
| 9 | Fechar o app e abrir de novo | Preferências e horas rezadas continuam; o Breviário abre rápido, sem copiar o banco de novo |
| 10 | Botões **Laudes ›** e **‹ Matinas** no fim da hora | Vão para a hora seguinte e para a anterior, mudando de dia quando preciso |
| 11 | No fim das Matinas, tocar no "Laudes" sublinhado | Abre Laudes do mesmo dia |
| 12 | Ícone **i**: Textos e créditos | Licença MIT e aviso sobre os rascunhos de IA |
| 13 | Bússola na aba: guia "Como rezar o Breviário" | Capítulos abrem e fecham; o botão do fim liga o modo de aprendizado |
| 14 | Modo avião ligado | Tudo continua funcionando (100% offline) |
| 15 | O resto do app (Exame, Terço, Orações, Ajustes) | Igual ao de antes |

## Se algo der errado

Anote o número do teste e o que apareceu. Se surgir uma tela de erro, mande o print.
