# Etapa 8 — Banco do Breviário no app

> **Objetivo:** levar o banco do Ofício para dentro do app Expo e criar a camada que o lê. É ela que a aba Breviário (Etapa 9) vai usar.
> **Data:** 17/11/2026. Banco do app da Etapa 7, com conteúdo `ce43404e0f30e01e`.

## 1. Resultado

| Critério | Resultado |
|---|---|
| Banco dentro do app | `assets/breviario/breviario.db`, com 16,4 MB (4,9 MB compactado). O Metro empacota o arquivo como asset: no pacote Android de teste, ele entrou com 17,2 MB. |
| Leitura no aparelho | `expo-sqlite` 16.0.10, a versão do Expo 54. Na primeira vez, o banco é copiado para a pasta do app e aberto só para leitura. |
| Troca de versão do banco | O nome do arquivo no aparelho leva o resumo do conteúdo (`breviario-ce43404e0f30e01e.db`). Quando o app traz um banco novo, ele importa o novo e apaga o antigo. Se o arquivo não confere com o manifesto, é importado de novo. |
| Camada de acesso | `src/breviario/repository.ts` traz as horas do Ofício, os dias do calendário e os metadados, com tipos TypeScript. Ela não depende do `expo-sqlite`, por isso é testável fora do app. |
| Teste contra o banco real | **61.360 horas e 7.670 dias, 0 falhas.** Cada hora lida pelo repositório é idêntica à leitura independente do banco. Também foram testados os casos de borda: data fora do período, data e hora inválidas e texto malicioso. |
| Desempenho (no computador, com `node:sqlite`) | 0,5 a 1,4 ms por hora. As Matinas de 24/12 (3.688 palavras) levam 1,7 ms na primeira vez e 0,14 ms depois. No celular deve ser algumas vezes mais lento, mas continua instantâneo para quem usa. |
| TypeScript | O projeto inteiro compila sem erros com `tsc --strict` (`npx tsc --noEmit`). |
| Status no texto rezado | Iguais aos da Etapa 7: 93,1% do DO (não revisado), 6,4% de rascunho de IA e 0,5% de neutros. Lacunas: 0. |

## 2. Como funciona

```ts
import { getBreviario, displayPtLine, HOUR_NAMES_PT } from '@/breviario';

const brev = await getBreviario();               // abre o banco (só na primeira chamada)
const laudes = await brev.getOffice('2026-12-08', 1);  // hora 1 = Laudes
const dia = await brev.getDay('2026-12-08');     // Imaculada Conceição, I classe, branco
```

- `getOffice(data, hora)` devolve o cabeçalho e os blocos. Cada bloco traz as linhas latinas, as portuguesas e o status de cada linha portuguesa:
  - `t`: DO, não revisado;
  - `r`: rascunho de IA;
  - `a`: aprovado;
  - `l`, `m` ou `e`: lacuna;
  - `n`: neutro.
- `displayPtLine(bloco, i)` dá a linha portuguesa pronta para exibir. Numa lacuna, devolve o latim, e nunca o inglês.
- `statusSummary(hora)` conta as palavras por status. Serve para o indicador "em revisão" da Etapa 9.
- `getDays(início, fim)` devolve os dias do calendário, para a lista de dias e a navegação.
- Há cache: linhas e blocos que se repetem, como o ordinário e o saltério, são lidos do banco uma vez só.
- **Web:** o Breviário fica indisponível. O `expo-sqlite` no navegador exige uma configuração especial, e o app é feito para Android e iOS. A aba vai mostrar um aviso (Etapa 9).

## 3. Arquivos

| Arquivo | |
|---|---|
| `src/breviario/repository.ts` | consultas e tipos, sem dependências |
| `src/breviario/database.ts` | abre o banco no aparelho com `expo-sqlite` e cuida da versão |
| `src/breviario/dbManifest.ts` | gerado: identidade do banco empacotado (resumo SHA-256, período, origem) |
| `src/breviario/index.ts` | ponto de entrada (`@/breviario`) |
| `assets/breviario/breviario.db` | o banco |
| `tools/breviario/app/exportar.py` | confere e copia o banco para o projeto e gera o manifesto |
| `tools/breviario/app/testar_repositorio.mjs` | teste do repositório contra o banco real |
| `metro.config.js` | aceita `.db` como asset |
| `package.json`, `app.json` | `expo-sqlite`, com o plugin |
| `tsconfig.json` | deixa de compilar `build/` e `vendor/`, que são fontes baixadas e motor do DO |
| `.gitattributes` | `*.db` binário |

## 4. Atenção para a publicação (Etapa 12)

1. **Precisa de um APK novo.** O `expo-sqlite` é um módulo nativo, e o app usa `runtimeVersion: appVersion`. Por isso:
   - Antes de publicar, é **obrigatório** aumentar a `version` em `app.json` (ex.: 1.0.0 → 2.0.0) e gerar um APK novo pelo EAS Build.
   - Se o Breviário for enviado só por atualização OTA para os aparelhos com o APK atual, o app quebra ao abrir a aba, porque o APK atual não tem o `expo-sqlite`.
2. **Tamanho.** O APK cresce cerca de 5 MB.
   - No aparelho, o banco ocupa 16,4 MB.
   - Na primeira abertura, o `expo-asset` deixa mais uma cópia temporária na pasta de cache, que o sistema pode limpar.
3. **Atualizar o banco por OTA** (Etapa 11) funciona: o banco é um asset referenciado pelo código. Mas cada atualização baixa os 16 MB inteiros. A Etapa 11 deve avaliar se vale mandar só as revisões, em vez do banco todo.
4. **Teste em aparelho ainda não feito.** Abrir o banco de verdade no Android (copiar o asset, abrir, consultar) só pode ser testado com o app rodando: no Expo Go, que já inclui o `expo-sqlite`, ou num APK de desenvolvimento. O teste vai junto com a tela da Etapa 9, que é quando o código passa a ser usado. Desta vez não rodei emulador nem servidor do Expo, porque deixam o computador lento.

## 5. Como reproduzir

```bash
python -I tools/breviario/traducao/aplicar.py
python -I tools/breviario/app/exportar.py
node tools/breviario/app/testar_repositorio.mjs
npx tsc --noEmit
```
