# Etapa 1 — Licenças e origem dos textos

> Parecer técnico para o módulo Breviário Romano de 1962 do Custódia.
> Data da pesquisa: 16/11/2026. Versão do Divinum Officium analisada: commit `d6c8066` (15/11/2026).
>
> **Aviso:** este documento não é parecer jurídico de advogado. Ele reúne fatos verificáveis e indica onde uma opinião jurídica profissional ainda é necessária.

## 1. Resumo

| Fonte | Situação | Pode usar? | Pendência |
|---|---|---|---|
| Código e arquivos de dados do Divinum Officium (DO) | Licença MIT, que o próprio projeto estende aos dados | Sim | Incluir o aviso MIT no app |
| Texto latino (Breviário de 1888 a 1962, Vulgata) | O DO declara que é domínio público "pelo que sabemos" | Sim, com risco residual baixo | Opinião jurídica sobre os textos compostos no século XX (item 3) |
| Saltério português (2019) | Sem fonte declarada; não corresponde às Bíblias publicadas pesquisadas | Juridicamente sim (MIT); quanto à qualidade, só após revisão | Perguntar a origem ao autor |
| Tradução portuguesa de 2026 | Contribuída ao repositório MIT; método não declarado; aceita sem revisão humana visível | Juridicamente sim (MIT); quanto à qualidade, **não**, enquanto não houver revisão humana | Tratar como rascunho (item 4) |
| Bíblia de Figueiredo (1794–1819) | Domínio público (autor morreu em 1797) | Sim | Modernizar a ortografia |
| Bíblia de Matos Soares | Autor morreu em 1957; protegida no Brasil e em Portugal até 31/12/2027 | **Não** antes de 01/01/2028, e só o texto original | Não usar por enquanto |

**Conclusão:** não há impedimento jurídico conhecido para começar o desenvolvimento. O risco principal é de **qualidade e de origem** da tradução portuguesa, não de licença.

## 2. Divinum Officium: código e dados

**Fatos verificados**
- `LICENSE` na raiz: MIT, "Copyright (c) 2026 Divinum Officium".
- A página de créditos (`web/www/horas/Help/credits.html`) diz que **o código e os dados** estão sob MIT. Ela também afirma que "todos os textos litúrgicos deste site são, pelo que sabemos, de domínio público" e que nenhuma permissão especial é necessária.
- A mesma página registra exceções em outros idiomas. Por exemplo, a "Polish-Newer" é usada **com permissão do detentor dos direitos**. Logo, "domínio público" não vale automaticamente para todos os idiomas.
- **A página de créditos não tem nenhuma seção sobre o português.** Não existe atribuição de fonte para a tradução portuguesa.
- O texto latino veio de uma digitalização do Breviário de Ratisbona (1888), feita pela University of St Michael's College (Toronto) e autorizada para "uso pessoal, educacional e não comercial razoável". Depois foi revisado com edições Pustet (1943), Benziger (1945), Burns Oates (1946), La Presse Catholique (1943) e Desclée/Mame (1962). A restrição de Toronto se refere às imagens digitalizadas. O texto de 1888 em si é domínio público.

**Obrigação para o Custódia:** a licença MIT exige incluir o aviso de copyright e o texto da licença em qualquer cópia de "partes substanciais". O app precisa de uma tela de **Créditos e licenças** com o texto MIT do DO (rascunho no item 7).

## 3. Texto latino da edição de 1961/1962

**Fatos**
- A maior parte do conteúdo é antiga e claramente de domínio público: salmos (Vulgata), leituras bíblicas, sermões dos Padres da Igreja, hinos medievais e orações.
- A Cidade do Vaticano protege obras anônimas por **70 anos após a publicação**. A Santa Sé é dona dos direitos das obras publicadas em seu nome (lei de 2017, art. 5, segundo a Wikimedia Commons; a lei anterior era a nº CXXXII/2011). O Brasil também protege obras anônimas por 70 anos após a publicação (Lei 9.610/98, art. 43).
- A edição típica de 1961 foi publicada pela Santa Sé. Se ela tiver alguma proteção própria, ela valeria até cerca de **2031–2032**. Só poderia alcançar textos **compostos no século XX**, como ofícios novos ou lições reescritas, e a organização da edição. Não alcança o texto antigo reproduzido.
- Muitos dos ofícios mais recentes já passaram de 70 anos (Imaculado Coração, 1944; Assunção, 1950; Realeza de Maria, 1954; São José Operário, 1955).

**Avaliação:** o risco é residual e baixo. O DO distribui esse texto abertamente há mais de 15 anos, declarando domínio público. **Não verifiquei** se a Santa Sé ou a Libreria Editrice Vaticana já fizeram alguma reclamação contra o DO ou contra apps que usam seus dados.

**Recomendação:** se o Custódia for distribuído **comercialmente** (pago ou com anúncios), pedir uma opinião rápida a um advogado de propriedade intelectual sobre os textos latinos compostos entre 1955 e 1961. Se for gratuito e sem fins lucrativos, o risco prático é muito baixo.

## 4. Tradução portuguesa do Divinum Officium

### 4.1 Saltério e primeiros arquivos (2019)
- Commit `74107d0` (12/04/2019), PR DivinumOfficium/divinum-officium#1117, de **Miguel Bastos** (`ofrades`, Portugal). A mensagem é "Add Portugues Folder & the psalms" e **não cita fonte nem tradutor**. O único comentário no PR, feito por um mantenedor, trata de arquivos em inglês.
- Comparei trechos do texto original de 2019 (Sl 1, 22, 50 e 129) com buscas na web. **Não correspondem** a Almeida, Ave-Maria, NVI, Figueiredo nem Matos Soares, pelas buscas feitas. Exemplos: "na cadeira pestilencial se não sentou"; "num lugar de pastos me colocou"; "Do profundo clamei a Vós, Senhor".
- Hipóteses: tradução própria do colaborador feita a partir da Vulgata, ou um livro impresso que não está na internet. **Não confirmado.**
- Em outubro de 2026, o saltério foi revisado em profundidade (cerca de 340 correções, PR DivinumOfficium/divinum-officium#5737). O texto atual já é uma obra derivada da versão de 2019.

### 4.2 Tradução de 2026 (Gustavo de Paula)
- 36 PRs entre setembro e outubro de 2026, todos aceitos pelo mantenedor `APMarcello3`.
- **Volume e velocidade (fato):** por exemplo, o martirológio de setembro a dezembro saiu num único dia e o de janeiro a agosto no dia seguinte. PRs com 1.500 a 4.000 linhas adicionadas foram aceitos **de 11 a 54 minutos** depois de abertos, com **zero comentários de revisão**:

  | PR | Linhas adicionadas | Tempo até o merge | Comentários de revisão |
  |---|---:|---:|---:|
  | #5559 (Saltério) | 4.007 | 23 min | 0 |
  | #5560 (Comum dos Santos) | 3.002 | 11 min | 0 |
  | #5565 (Martirológio) | 1.483 | 40 min | 0 |
  | #5575 (Páscoa e festas) | 2.382 | 54 min | 0 |
  | #5737 (revisão do saltério) | 704 | 3 h 22 min | 0 |

- **Método declarado:** "traduzido do latim, conferido com o espanhol e o italiano". A revisão é descrita como "uma passagem independente que lia latim e português lado a lado, repetida até uma rodada não achar nada". **Nenhum revisor humano é nomeado.**
- A auditoria de 715 problemas desse mesmo trabalho (issue `gustavo-depaula/divinum-officium#43`) foi publicada com a assinatura "Generated by Claude Code".
- **Inferência, não confirmada:** é muito provável que tradução e revisão tenham sido feitas com ajuda de IA. O autor não declara isso.
- **Ortografia:** europeia, anterior ao Acordo de 1990 ("prémio", "cousas"), por decisão explícita do tradutor.

**Situação jurídica:** as contribuições foram enviadas a um repositório MIT. Pelos Termos do GitHub, o que entra no repositório fica sob a mesma licença. Se o texto for produto de IA, talvez nem haja direito autoral sobre ele. **Juridicamente, o uso é possível.**

**Situação de qualidade:** pelo critério do projeto (conteúdo revisado, nada de tradução automática sem validação), **toda a tradução portuguesa do DO deve entrar no Custódia com status "não revisada"**. Isso vale também para o saltério de 2019, que tem origem desconhecida. Cada bloco só passa a "aprovado" depois de revisão humana registrada na Etapa 7.

> **Impacto no plano:** a Etapa 7 deixa de ser só "traduzir o que falta". Ela passa a incluir **revisar 100% do português existente**, o que aumenta bastante o volume de trabalho humano.

## 5. Bíblias portuguesas em domínio público (para as leituras de Matinas)

| Bíblia | Base | Situação | Observações |
|---|---|---|---|
| **Antônio Pereira de Figueiredo** (1725–1797), 7 volumes, 1794–1819 | Vulgata | **Domínio público** | Digitalizações: Atla Digital Library, Princeton Theological Seminary e a edição de Londres de 1828. Ortografia do século XVIII; precisa de modernização ortográfica (permitida) e de alinhamento verso a verso com as lições do breviário |
| **Matos Soares** (Porto, 1933–34; morreu em 1957) | Vulgata | Protegida até 31/12/2027 (Brasil: 70 anos contados de 1º de janeiro do ano seguinte à morte, art. 41). Em Portugal, 70 anos após a morte | Não usar antes de 2028. Mesmo depois, só o texto do próprio Matos Soares: as revisões posteriores e as edições das Paulinas podem ter direitos próprios |
| Almeida, Ave-Maria, CNBB, Jerusalém e outras | Hebraico/grego ou modernas | Protegidas, ou não seguem a Vulgata | Não usar |

As lições dos Padres e as vidas de santos (2º e 3º noturnos) **não têm** tradução portuguesa em domínio público conhecida. Precisarão de tradução humana nova. **Não verifiquei** se existe algum breviário romano bilíngue latim-português anterior a 1962 que tenha caído em domínio público. Isso fica como pesquisa bibliográfica da Etapa 7.

## 6. Ações recomendadas

| # | Ação | Quem | Status |
|---|---|---|---|
| A1 | Incluir a tela "Créditos e licenças" com o texto MIT do DO (Etapa 9) | Desenvolvimento | Pendente |
| A2 | Registrar em cada bloco de texto: fonte, arquivo e seção do DO, commit e status de revisão (Etapa 3) | Desenvolvimento | Pendente |
| A3 | Perguntar ao autor do saltério de 2019 qual foi a fonte | Willian | Rascunho no item 8, **não enviado** |
| A4 | Perguntar ao tradutor de 2026 o método e se houve revisão humana | Willian | Rascunho no item 8, **não enviado** |
| A5 | Definir se o Custódia será gratuito ou comercial, para decidir sobre a opinião jurídica do item 3 | Willian | **Decisão pendente** |
| A6 | Definir a ortografia do app (Brasil ou Portugal); isso afeta a revisão de todo o português | Willian | **Decisão pendente** (pode ficar para a Etapa 7) |
| A7 | Fixar um commit de referência do DO para cada geração do banco (Etapa 3) | Desenvolvimento | Pendente |

## 7. Rascunho da tela de créditos

> **Textos litúrgicos.** O texto latino e parte da tradução portuguesa vêm do projeto Divinum Officium (divinumofficium.com), distribuído sob a Licença MIT. Copyright (c) 2026 Divinum Officium. [texto integral da licença MIT]
>
> O texto latino segue o Breviarium Romanum conforme as rubricas de 1960. Textos marcados como "tradução pendente" ou "em revisão" ainda não foram revisados pela equipe do Custódia.

## 8. Rascunhos de mensagens (NÃO ENVIADOS)

**A3 — para Miguel Bastos (`ofrades`), sobre o saltério de 2019:**
> Olá, Miguel. Estou desenvolvendo um app católico gratuito que vai usar os textos do Divinum Officium, e queria registrar corretamente a origem do saltério português que você enviou em 2019 (PR #1117). A tradução foi feita por você a partir da Vulgata, ou veio de alguma edição impressa? Se veio de um livro, poderia indicar título, tradutor e ano? Obrigado!

**A4 — para Gustavo de Paula (`gustavo-depaula`), sobre a tradução de 2026:**
> Olá, Gustavo. Estou desenvolvendo um app católico que vai usar a tradução portuguesa do Divinum Officium, e quero apresentar ao usuário o grau de revisão de cada texto. Você poderia contar como a tradução foi feita (por você, com ajuda de ferramentas de IA, ou um misto) e se alguma parte passou por revisão humana além da sua? Também tenho interesse em contribuir de volta com revisões. Obrigado pelo trabalho!

## 9. O que não foi verificado

- Se existe reclamação de direitos da Santa Sé ou da LEV contra o DO ou contra apps derivados.
- O texto exato da lei vaticana de 2017. Usei um resumo secundário (Wikimedia Commons).
- A origem real do saltério português de 2019.
- O método real da tradução de 2026 (uso de IA é inferência).
- Se existe um breviário bilíngue latim-português em domínio público.

## Fontes

- Divinum Officium, `LICENSE` e `web/www/horas/Help/credits.html` (commit `d6c8066`).
- PRs DivinumOfficium/divinum-officium#1117, #5559, #5560, #5565, #5569, #5575 e #5737 (metadados obtidos pela API do GitHub).
- Issue `gustavo-depaula/divinum-officium#43` (auditoria pt-BR).
- [Wikimedia Commons — Copyright rules: Vatican City](https://commons.wikimedia.org/wiki/Commons:Copyright_rules_by_territory/Vatican_City)
- [Portolano Cavallo — Copyright and the Vatican (2013)](https://portolano.it/en/news/copyright-and-the-vatican)
- [Lexology — New legislation on copyright in the Vatican City State](https://www.lexology.com/library/detail.aspx?g=969fd6cc-4c94-46de-8854-ae0eced10b0b)
- [Wikipedia — Matos Soares](https://en.wikipedia.org/wiki/Matos_Soares)
- [Wikipedia — António Pereira de Figueiredo](https://en.wikipedia.org/wiki/Ant%C3%B3nio_Pereira_de_Figueiredo)
- [Atla Digital Library — Figueiredo, Testamento Velho](https://dl.atla.com/concern/works/cj82kb83b?locale=en)
- [Princeton Theological Seminary — Figueiredo, Novo Testamento](https://commons.ptsem.edu/id/novotestamentotr04pere)
- Lei 9.610/1998 (Brasil), arts. 41 e 43.
