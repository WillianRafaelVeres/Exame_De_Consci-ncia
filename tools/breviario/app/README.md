# Banco do Breviário no app (Etapa 8)

| Arquivo | Para quê |
|---|---|
| `exportar.py` | Copia `build/breviario/breviario-app.db` para `assets/breviario/breviario.db` e gera `src/breviario/dbManifest.ts`. Antes de copiar, confere a integridade do SQLite, roda `conferir.py` e garante que nenhuma linha em inglês ficou. |
| `gerar_atualizacao.py` | Etapa 11: gera `src/breviario/contentPatch.json`, o pacote de atualização enviado por OTA, comparando o banco novo com o banco empacotado. Veja `docs/breviario/etapa-11-atualizacoes.md`. |
| `testar_atualizacao.mjs` | Confere que banco empacotado + pacote = banco novo, em todas as horas. |
| `testar_aprendizado.mjs` | Etapa 10: confere as explicações do modo de aprendizado em todas as horas. |
| `testar_repositorio.mjs` | Testa `src/breviario/repository.ts` contra o banco real, com `node:sqlite` (Node 22.6 ou mais novo). Compara cada hora com uma leitura independente do banco e confere o calendário, os casos de borda e o tempo das consultas. |
| `auditar_variacao_diaria.mjs` | Compara o texto de cada Hora entre dias vizinhos, parte por parte, e falha se algum dia repetir o anterior sem motivo litúrgico. Resultado em `docs/breviario/auditoria-variacao-diaria-2.0.3.md`. |
| `day-rollover.test.mjs` | Regras da virada do dia (`src/breviario/ui/dayRollover.ts`): data local, dia escolhido e Hora deixada aberta. |
| `testar_virada_web.mjs` | As mesmas regras nas telas, na prévia Web com relógio simulado. Precisa do Metro local. |

```bash
python -I tools/breviario/traducao/aplicar.py     # banco do app (Etapa 7)
python -I tools/breviario/app/exportar.py         # coloca no projeto Expo
node tools/breviario/app/testar_repositorio.mjs   # 61.360 horas; --amostra 300 para um teste rápido
```

**No app:**
- `src/breviario/repository.ts`: as consultas, sem depender do expo-sqlite;
- `src/breviario/database.ts`: abre o banco no aparelho;
- `src/breviario/index.ts`: ponto de entrada.

O Metro empacota o arquivo `.db` como asset, porque `metro.config.js` acrescenta `db` em `assetExts`.
