# Etapa 7 — Tradução e revisão do português

> **Objetivo:**
> - preencher as lacunas do português;
> - corrigir os textos portugueses que não correspondem ao latim;
> - passar tudo para a ortografia do Brasil;
> - montar a revisão humana de 100% do português, como decidido na Etapa 1.
>
> **Data:** 17/11/2026. DO no commit `d6c8066`, com os 2 patches da Etapa 6. Período 2025–2045.

## 1. Decisões (17/11/2026)

| Pergunta | Decisão |
|---|---|
| O que o app pode mostrar no lançamento? | Português **ainda não revisado**, com a marca "em revisão". A revisão continua depois do lançamento e chega por atualizações de conteúdo (Etapa 11). |
| Como preencher as 228 mil palavras que faltavam? | **Rascunho de tradução feito por IA** a partir do latim, marcado como "rascunho, não revisado", e posto na fila de revisão. |
| Quem revisa? | O próprio Willian, aos poucos, numa página local (item 5). |

A Bíblia de Figueiredo, em domínio público, **não foi usada**. Não achei texto digital dela, só fotos das edições de 1794–1828. Para usá-la seria preciso reconhecer o texto dessas fotos, corrigir e alinhar verso a verso.

## 2. Resultado

| Critério | Resultado |
|---|---|
| Lacunas do português | **0.** As 11.775 linhas distintas que estavam em latim (222 mil palavras latinas) ganharam rascunho de tradução. |
| Coluna portuguesa do app | **100% em português.** É texto rezado no período, contando cada vez que aparece: 93,1% vêm do DO, não revisados; 6,4% são rascunhos de IA, não revisados; 0,5% são neutros (números e referências). |
| Horas com algum rascunho de IA | 33,6% das 61.360 horas. Quase todas são Matinas e as horas do Próprio. |
| Português do DO de outro santo (Etapa 5) | **Corrigido.** As 5 orações e comemorações com santo trocado (24/11, 14/04, 17/04 e 24/07) foram traduzidas de novo do latim. |
| Ortografia do Brasil | **Aplicada** ao português do DO: 237 palavras distintas, em 8.907 linhas (item 4). |
| Validação automática dos rascunhos | **0 erros** nos 66 lotes. Restam 88 avisos, conferidos pelos tradutores: 85 são números romanos do latim ("Hebdomadam II") escritos como "2ª semana" no português; 3 são de tamanho (comparativos e verbos que o português diz com mais palavras). |
| Dúvidas anotadas pelos tradutores | **302**, em [`traducao/duvidas-do-tradutor.csv`](traducao/duvidas-do-tradutor.csv), em ordem de data. Elas também aparecem na página de revisão. |
| Banco do app x banco do motor (`conferir.py`) | **0 problemas** em 229.056 linhas portuguesas. Latim, horas, calendário e cabeçalhos são idênticos, e cada linha portuguesa tem uma origem explicada. |
| Revisão humana | **Ferramenta pronta e testada.** Nada foi revisado ainda: 31.533 textos distintos na fila (item 5). |

## 3. Como a tradução foi feita

1. **Separação do motor.** O banco do motor (`breviario.db`) continua sendo a cópia fiel do DO, conferida pela Etapa 3 e pela Etapa 6. A tradução é uma **camada separada**: `tools/breviario/traducao/aplicar.py` gera `breviario-app.db` e muda **só** `block.pt` e `block.pt_status`. Os status estão em [`formato-do-banco.md`](formato-do-banco.md). Os novos são `r` (rascunho de IA) e `a` (aprovado).
2. **Fila.** `fila.py` juntou cada linha pendente uma única vez. A chave é o texto latino. As linhas foram para 66 lotes de cerca de 3.500 palavras, com as **mais rezadas primeiro**. Cada linha levou junto as vizinhas do bloco, com a tradução do DO quando existia, para manter os responsórios e as antífonas repetidas com as mesmas palavras.
3. **Guia de estilo** (`tools/breviario/traducao/guia-de-estilo.md`):
   - Traduzir o latim do Breviário, isto é, a Vulgata, e nunca copiar Bíblias modernas, que têm direitos autorais.
   - *Vós* para Deus e *vós* para Nossa Senhora e os santos; pronomes de Deus com maiúscula (*Ele*, *Lhe*, *-O*).
   - Fórmulas fixas iguais às do DO.
   - Sinais `*` e `†` mantidos na mesma quantidade.
   - Uma linha traduzida por linha latina; hinos em prosa, verso a verso.
   - Ortografia do Brasil.
4. **Tradução.** Cada lote foi traduzido por um agente de IA (Claude) com o guia de estilo. O agente anotou as dúvidas reais e rodou o validador até não restar nenhum erro.
5. **Validador** (`validar.py`). Barra a linha quando:
   - falta um id ou sobra um id;
   - a quantidade de `*` ou `†` difere da do latim;
   - sobrou latim (4 palavras seguidas do original, ou a maioria das palavras igual);
   - aparece grafia de Portugal;
   - a linha não começa com letra (a capitular é desenhada em vermelho).

   Avisa quando o tamanho ou os números diferem muito do latim. Antes de usar, testei o validador contra 20 mil traduções do DO: só 9 erros falsos, sem contar a grafia de Portugal, que no DO é esperada.
6. **Consistência** (`consistencia.py`). Depois de todos os lotes:
   - As letras hebraicas das Lamentações passaram para a forma latina do saltério do DO ("Aleph.", "Teth."), em 33 linhas.
   - As partes repetidas dos responsórios já estavam iguais ao ℟.
   - "Onus" nos Profetas ficou uniformizado como "Peso", em 2 linhas.

   Cada ajuste fica registrado no próprio rascunho, no campo `ajuste`.

## 4. Ortografia do Brasil

O português do DO usa a grafia de Portugal anterior a 1990, por escolha do tradutor. `ortografia.py` converte palavra por palavra, com **duas fontes**:
- **Lista revisada à mão** (`dados/ortografia-ptbr.tsv`): acção → ação, baptismo → batismo, recto → reto, óptimo → ótimo, Egipto → Egito, cousas → coisas, connosco → conosco, omnipotente → onipotente, registo → registro.
- **Regras gerais seguras:**
  - é/ó antes de m/n + vogal → ê/ô: António → Antônio, género → gênero, Unigénito → Unigênito;
  - pecámos → pecamos;
  - há-de → há de;
  - mês com minúscula depois de "de".

**Ficam como estão:**
- as formas que o Brasil também usa: aspecto, intacto, corrupção, facção, acepção;
- os nomes franceses: Frémiot, Ménat.

Vocabulário e sintaxe não foram mexidos: isso é trabalho da revisão. A lista completa das trocas está em [`traducao/ortografia-alteracoes.csv`](traducao/ortografia-alteracoes.csv).

## 5. Revisão humana

```bash
python -I tools/breviario/traducao/revisao/servidor.py
```

Abra http://127.0.0.1:8765.

**Como funciona:**
- **A tela.** Você escolhe a data e a hora. A página mostra a hora como ela vai ser rezada, com latim e português lado a lado. Cada linha portuguesa traz uma marca: "DO · não revisado", "rascunho IA" ou "aprovado". As dúvidas do tradutor aparecem embaixo da linha.
- **Os botões:**
  - **Aprovar.**
  - **Corrigir:** edita o texto, e a correção vale como aprovação.
  - **Comentar.**
  - **Desfazer.**
  - Num bloco com várias linhas, há também "Aprovar as N linhas deste bloco", que pede confirmação.
- **Onde fica o resultado.** Cada ação vira uma linha em `tools/breviario/traducao/dados/revisao.jsonl`, que vai para o git e guarda o revisor, a data e onde a linha foi vista.
- **Como chega ao app.** `aplicar.py` gera o banco de novo, e as linhas revisadas passam a `a`.
- **O que uma aprovação cobre.** Ela vale para o par (latim, português). O mesmo texto em outros dias já fica aprovado. Se o texto mudar depois, a aprovação deixa de valer.
- **No celular.** Com `--rede`, a página abre no celular, no mesmo Wi-Fi. A página não tem senha.

**Teste.** Abri a página no navegador do app. Aprovar e corrigir funcionaram, e a correção chegou ao banco. Os dados do teste foram apagados.

**Ordem sugerida de revisão:**
1. As 302 dúvidas dos tradutores.
2. O ordinário e o saltério, que se repetem todos os dias e por isso aprovam muitos textos de uma vez.
3. Os dias seguintes, à medida que forem rezados.

## 6. O que fica pendente ou é conhecido

- **Tudo está sem revisão.** 100% do português, do DO e dos rascunhos de IA, ainda não foi revisado por uma pessoa. O app deve mostrar a marca "em revisão" (Etapa 9).
- **A tela de créditos** (Etapa 9) deve dizer que parte da tradução é **rascunho feito por IA (Claude), não revisado**, além do aviso MIT do DO.
- **Pronomes de Deus na 3ª pessoa.** A regra da maiúscula (*Ele*, *Lhe*) entrou no guia depois dos lotes 1 a 7. Alguns textos desses lotes podem ter minúscula, e a revisão deve uniformizar.
- **Variações entre lotes:** as grafias de alguns nomes de lugares e de santos ficam para a revisão uniformizar (estão nas dúvidas).
- **Possíveis erros no latim do DO**, achados pelos tradutores e anotados nas dúvidas. Não corrigi nenhum, porque é preciso conferir num breviário impresso:
  - "possidébit" em Pr 8,22, já apontado na Etapa 6;
  - "febris" em vez de "fabris";
  - "Apóstolos" em vez de "Apostolus";
  - "Martyrum" em S. Canuto;
  - lições que parecem cortadas em S. Gregório, S. Agostinho, S. Beda e Sete Dores.
- **Custo da tradução.** Os 66 lotes usaram cerca de 9,5 milhões de tokens de IA. Novas lacunas, por exemplo depois de atualizar o DO, entram na fila sozinhas: `fila.py` só monta lotes do que ainda não tem rascunho.

## 7. Como reproduzir

```bash
python -I tools/breviario/traducao/ortografia.py     # relatório da conversão
python -I tools/breviario/traducao/fila.py           # lotes do que falta (hoje: 0)
python -I tools/breviario/traducao/consistencia.py   # passada de consistência (hoje: 0 mudanças)
python -I tools/breviario/traducao/aplicar.py        # gera build/breviario/breviario-app.db
python -I tools/breviario/traducao/conferir.py       # confere contra o banco do motor
```

**Arquivos novos:**
- `tools/breviario/traducao/`: código, guia de estilo e README;
- `tools/breviario/traducao/dados/`:
  - os rascunhos (66 arquivos, com chave latina, tradução, autor, data e dúvida);
  - a lista da ortografia;
  - a lista de textos para traduzir de novo;
  - as revisões;
- `docs/breviario/traducao/`: as trocas de ortografia e as dúvidas dos tradutores.
