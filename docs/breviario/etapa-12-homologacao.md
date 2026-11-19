# Etapa 12 — Testes finais e homologação

> **Objetivo:** gerar o Ofício inteiro de novo com o motor corrigido, refazer todas as conferências, integrar o app atual e deixar o Breviário pronto para o lançamento, que depende da sua aprovação.
> **Data:** 17 e 18/11/2026.

## 1. Resultado

| Critério | Resultado |
|---|---|
| Geração completa com os 2 patches da Etapa 6 | **61.360 horas, 0 erros**, em 4h20 com 11 processos. |
| Geração nova x cache usado nas Etapas 7 a 11 | **0 horas diferentes em 61.360.** Isso confirma que copiar as horas que não podiam mudar, na Etapa 6, estava certo. |
| Motor x banco (`verify.py`, todas as horas) | **0 diferenças.** |
| Calendário (`check_calendar.py`) | **0 diferenças não explicadas**: Páscoa, tempos, festas, regras, Missalemeum, Ordos e tabela `day`. |
| Rubricas de 1960 (`check_rubrics.py`, 9 regras) | **0 diferenças.** |
| Vulgata (`check_vulgate.py`) | Igual à Etapa 6: salmos 2.639/2.641, cânticos 172/190, leituras 5.239/5.429. |
| Tradução | Nenhuma lacuna nova (a fila de tradução está vazia). O banco do app foi conferido contra o motor (`conferir.py`): **0 problemas** em 229.056 linhas. |
| Banco do app | `assets/breviario/breviario.db`, com 16,4 MB e conteúdo `895fa6b8d0e2`. O pacote de atualização foi zerado (versão 0). |
| Testes do app | Repositório: 61.360 horas, **0 falhas**. Modo de aprendizado: todas as partes obrigatórias reconhecidas. Atualizações: banco + pacote = banco novo, **0 diferenças**. TypeScript: **sem erros**. |
| Pacote Android do app completo (`expo export`) | **Gerado.** O código tem 3,5 MB, e o banco de 17,2 MB entrou como arquivo do app. |
| Integração com o `main` | O branch recebeu os 3 commits novos do `main` (exame de consciência ampliado, projeto EAS). O conflito foi só no `.gitignore`, e o `main` não foi alterado. |
| Versão do app | **2.0.0**, com código de versão Android 3. Como `runtimeVersion` segue a versão do app, as atualizações OTA do app 1.0.0 nunca recebem o Breviário, que precisa do APK novo por causa do `expo-sqlite`. |

## 2. O que depende de você antes do lançamento

1. **Testar no celular:** [`roteiro-teste-celular.md`](roteiro-teste-celular.md), com 15 itens e cerca de 15 minutos no Expo Go. É o único teste que eu não consigo fazer daqui: abrir o banco de verdade num Android.
2. **Gratuito ou comercial.** Se o app for comercial (pago ou com anúncios), a Etapa 1 recomenda uma opinião jurídica rápida sobre os textos latinos compostos entre 1955 e 1961.
3. **Aprovação final do lançamento.**

## 3. Passos do lançamento (só com a sua autorização)

1. **Integrar o Breviário ao `main`:** fazer o merge de `feature/breviario` no `main`.
2. **APK de teste:** `npm run build:android:apk` (perfil `preview` do EAS Build). Depois, instalar e repetir o roteiro de teste no APK.
3. **Distribuir o APK**, ou o build de produção (`production`, app-bundle), como você já faz.
4. **Depois do lançamento:**
   - As revisões da tradução vão por pacote, via OTA, como descrito na [Etapa 11](etapa-11-atualizacoes.md).
   - As atualizações OTA feitas a partir do `main` passam a valer só para o APK 2.0.0.
   - Quem tem o APK 1.0.0 continua recebendo só o que for publicado para a versão 1.0.0. Para ver o Breviário, precisa instalar o APK novo.

## 4. Conferências humanas recomendadas

Estes itens não bloqueiam o lançamento, porque a tradução sai marcada como "em revisão". Mas continuam em aberto:

| Item | Onde |
|---|---|
| Revisão do português: 31.533 textos distintos, começando pelas 302 dúvidas dos tradutores | página local de revisão (Etapa 7) e [`traducao/duvidas-do-tradutor.csv`](traducao/duvidas-do-tradutor.csv) |
| 40 dias difíceis conferidos com um breviário impresso de 1961/62 | [`fidelidade/amostra-dias-dificeis.md`](fidelidade/amostra-dias-dificeis.md) |
| 80 linhas bíblicas diferentes da Vulgata eletrônica | [`fidelidade/vulgata-diferencas.csv`](fidelidade/vulgata-diferencas.csv) |
| Possíveis erros no latim do DO (Pr 8,22 "possidébit"; lições cortadas) | dúvidas dos tradutores; Etapa 6 |
| Textos do modo de aprendizado (~2 mil palavras) | `src/breviario/learn.ts`, `src/breviario/guide.ts` |
| Completas de Finados | Etapa 6, item 5 |

**Opcional:** propor os 2 patches do motor ao projeto Divinum Officium. Isso publica algo em seu nome, então só faço com a sua autorização.

## 5. Como reproduzir tudo

```bash
tools/breviario/setup_vendor.sh                              # motor do DO + patches
python -I tools/breviario/pipeline/generate.py --workers 11  # ~4h20
bash tools/breviario/release/fechamento.sh                   # banco, conferências, tradução, app, testes
npx expo export --platform android --output-dir build/expo-export
```
