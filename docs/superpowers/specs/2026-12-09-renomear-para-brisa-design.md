# Renomear o app de Custodia para Brisa

Data: 09/12/2026. Registro completo no Obsidian da Unum: `App católico/Renomeação do app.md`.

## Por quê

Rafael vai melhorar o app para vender no futuro, como produto da Unum. "Custódia" não faz sentido para o app. O novo nome, **Brisa**, segue o padrão do Levi: uma ligação indireta com a Bíblia. Em 1Rs 19,12, Elias encontra Deus na brisa suave, que é a oração em silêncio.

## Objetivos

- Quem usa o app vê "Brisa" em todo lugar: nome no celular, tela Sobre, aviso de atualização.
- O app nasce com a identidade da Unum na loja: `com.unum.brisa` (Android e iOS).

## Não objetivos

- Não mudar logo, cores nem telas. A cruz dourada continua.
- Não publicar nada: build, atualização OTA e loja só com aprovação do Rafael.
- Não mexer na documentação histórica do Breviário (`docs/breviario`, `tools/breviario`). Lá "custodia" às vezes é a palavra latina, dentro dos textos.

## Anti-objetivos (seria falha)

- Perder dados ou travar o PIN de quem usa. Por isso as chaves internas `custodia:` e o sal do PIN (`custodia_local_salt_v1`) **não mudam**.
- Quebrar as atualizações automáticas. Por isso o `slug` (`custodia-local`) e o `projectId` do EAS **não mudam**.

## Abordagens consideradas

- A. Trocar só o nome visível e manter `com.custodia.app`. Sem risco, mas "custodia" ficaria para sempre no identificador da loja.
- **B. Nome visível mais identificador novo `com.unum.brisa`.** Escolhida pelo Rafael em 09/12/2026. O app ainda não está na loja, então este é o único momento em que a troca não custa nada. Custo: o APK de teste atual vira outro app, e os dados de teste dele não passam para o novo.

## O que muda

| Onde | De | Para |
| --- | --- | --- |
| `app.json` `expo.name` | Custodia | Brisa |
| `app.json` `android.package` e `ios.bundleIdentifier` | com.custodia.app | com.unum.brisa |
| `app.json` `scheme` | custodia-local | brisa (o código não usa links internos) |
| `package.json` `name` | custodia | brisa |
| `app/(tabs)/settings.tsx` (Sobre) | Custodia | Brisa |
| `src/hooks/useAutoUpdate.ts` (aviso) | "do Custodia" | "do Brisa" |
| `COMO_RODAR.md` | Custodia | Brisa |

## Fica para o construtor

- Conferir se nenhum outro texto visível ao usuário cita "Custodia".
- Validar com `tsc` e `expo-doctor`. O teste no celular fica com o Rafael, num build novo, que só sai com a aprovação dele.
- Trabalhar no branch `feature/brisa`, sem push.
