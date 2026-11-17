# Etapa 11 — Atualizações de conteúdo

> **Objetivo:** levar ao app as revisões da tradução feitas depois do lançamento, sem baixar de novo o banco de 16 MB e sem gerar um APK novo a cada revisão.
> **Data:** 17/11/2026.

## 1. Como funciona

```
APK (raramente)        assets/breviario/breviario.db  (16 MB, o "banco base")
OTA (a cada revisão)   src/breviario/contentPatch.json (só as diferenças: alguns KB a centenas de KB)
App                    banco base + pacote = o que a pessoa vê (o pacote é aplicado na leitura; o banco no aparelho não é alterado)
```

- **O pacote** traz só o que mudou em relação ao banco base:
  - o status (aprovado) e o texto corrigido das linhas portuguesas;
  - os nomes de festas.

  Ele vai **dentro do código JavaScript** e chega pela atualização OTA que o app já usa (EAS Update).
- **O pacote vale só para o banco de onde foi gerado** (campo `base`, o SHA-256 do banco). Se o banco do aparelho for outro, o pacote é ignorado e o app mostra o banco como está.
- **Quando o banco base muda**, o `exportar.py` zera o pacote, porque as revisões já estão no banco novo.

## 2. Resultado dos testes

O teste usou 400 revisões simuladas: 340 aprovações e 60 correções. Depois foram apagadas.

| Teste | Resultado |
|---|---|
| Tamanho do pacote | **125 KB** para 400 revisões: 3.802 blocos mudados e 56 linhas novas. A primeira versão tinha 423 KB; caiu ao guardar só o status quando o texto não muda. |
| Banco base + pacote = banco novo, hora a hora (`testar_atualizacao.mjs`) | **0 diferenças nas 61.360 horas e nos 7.670 dias.** O pacote alterou 61.005 horas, porque fórmulas como "Graças a Deus" aparecem em quase todas. |
| Correção de nome de festa pelo pacote | 2 nomes alterados, 0 diferenças. |
| Pacote de outro banco | É ignorado: o app mostra o banco como está. |
| Banco novo com mudança fora da tradução (teste: cor de um dia) | O gerador **recusa** e manda trocar o banco inteiro. O pacote anterior fica intacto. |
| Repositório sem pacote | O teste da Etapa 8 continua com 0 falhas. |
| TypeScript | O projeto compila sem erros. |

**Limite:** acima de 1,5 MB o gerador recusa o pacote e recomenda trocar o banco inteiro. Pela medida acima, isso só acontece depois de alguns milhares de revisões, quando já vale lançar uma versão nova do app.

## 3. Processo de publicação

### Revisões da tradução (sem APK novo)

```bash
python -I tools/breviario/traducao/revisao/servidor.py   # revisar (http://127.0.0.1:8765)
python -I tools/breviario/traducao/aplicar.py           # banco do app com as revisões
python -I tools/breviario/traducao/conferir.py          # 0 problemas
python -I tools/breviario/app/gerar_atualizacao.py      # src/breviario/contentPatch.json
node tools/breviario/app/testar_atualizacao.mjs        # 0 diferenças
```

Depois:
1. Faça o commit de `dados/revisao.jsonl` e de `contentPatch.json`.
2. Publique pela atualização OTA de sempre (`npm run update:publish`), a partir do `main`, depois que o Breviário já estiver no ar.

A publicação é sempre decisão sua: nada é publicado automaticamente.

### Banco novo inteiro (com versão nova do app)

O banco inteiro precisa ser trocado quando:
- o motor gera tudo de novo (geração completa da Etapa 12);
- o período passa de 2045;
- o pacote passa de 1,5 MB;
- muda algo além da tradução (o gerador avisa).

```bash
python -I tools/breviario/traducao/aplicar.py
python -I tools/breviario/app/exportar.py               # copia o banco e zera o pacote
node tools/breviario/app/testar_repositorio.mjs
```

Depois aumente a `version` em `app.json` e gere o APK novo.

Também dá para mandar o banco novo por OTA, porque o banco é um asset referenciado pelo código. Mas a atualização passa a baixar o arquivo inteiro, e por isso é melhor fazer junto com uma versão nova.

> **Primeira publicação do Breviário:** precisa obrigatoriamente de APK novo (o `expo-sqlite` é módulo nativo; ver a Etapa 8). As atualizações por pacote valem a partir daí.

## 4. Arquivos

| Arquivo | |
|---|---|
| `tools/breviario/app/gerar_atualizacao.py` | gera o pacote comparando o banco novo com o banco base; recusa mudanças fora da tradução |
| `tools/breviario/app/testar_atualizacao.mjs` | confere que banco base + pacote = banco novo, em todas as horas e dias |
| `tools/breviario/app/exportar.py` | ao trocar o banco, zera o pacote |
| `src/breviario/contentPatch.json` | o pacote (hoje vazio, versão 0) |
| `src/breviario/repository.ts` | aplica o pacote ao ler blocos, linhas e nomes; `getInfo()` informa a versão |
| `src/breviario/database.ts` | carrega o pacote junto com o banco |
| `app/breviario/creditos.tsx` | mostra o número de revisões e a versão da atualização |
