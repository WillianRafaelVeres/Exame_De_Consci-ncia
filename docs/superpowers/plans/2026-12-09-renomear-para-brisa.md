# Renomear para Brisa: plano de implementação

**Goal:** o app aparece como "Brisa", com o identificador `com.unum.brisa`, sem perder dados nem as atualizações.

**Spec:** `docs/superpowers/specs/2026-12-09-renomear-para-brisa-design.md`

## Restrições globais

- Não mudam: as chaves `custodia:*`, `custodia_local_salt_v1`, `slug: custodia-local`, `extra.eas.projectId`, `updates.url`, assets, `docs/breviario/**`, `tools/breviario/**`.
- Sem push, build, OTA nem loja.

## Foco da revisão

1. A versão anterior com o PIN do cofre continua abrindo: o sal não pode mudar.
2. Os dados salvos continuam aparecendo: nenhuma chave `custodia:` muda.
3. As atualizações OTA continuam funcionando: o `slug` e o `projectId` não mudam.
4. Não sobra texto visível com "Custodia" em `app/` e `src/`, fora as chaves.

### Tarefa 1: trocar nome e identificador

**Arquivos:** `app.json`, `package.json`, `package-lock.json` (o campo name), `app/(tabs)/settings.tsx:371`, `src/hooks/useAutoUpdate.ts:37`, `COMO_RODAR.md:1,74`.

- [ ] Em `app.json`: `name` vira "Brisa"; `ios.bundleIdentifier` e `android.package` viram `com.unum.brisa`; `scheme` vira `brisa`.
- [ ] Em `package.json` e `package-lock.json` (só os campos `name` da raiz): `brisa`.
- [ ] Na tela Sobre, `Custodia` vira `Brisa`. No aviso de atualização, "do Custodia" vira "do Brisa". No `COMO_RODAR.md`, Custodia vira Brisa.
- [ ] Verificar: em `app/` e `src/`, `grep -rn "Custodia"` não devolve nada; as chaves `custodia:` continuam com a mesma contagem de antes (22).
- [ ] Verificar: `npx tsc --noEmit` sem erros novos; `npx expo-doctor` sem erros novos.
- [ ] Commit no branch `feature/brisa`.
