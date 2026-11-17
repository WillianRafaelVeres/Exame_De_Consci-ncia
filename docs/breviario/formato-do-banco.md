# Formato do banco do Breviário (`breviario.db`)

> Gerado por `tools/breviario/pipeline/build_db.py` (ofícios) e `kalendarium.py` (calendário). Versão do esquema: **2**.
> Este documento é a referência para o app (Etapa 8) e para os relatórios (Etapa 5).
>
> Versões: **1** (Etapa 3) ofícios; **2** (Etapa 4) acrescenta as tabelas `day` e `name` (calendário).
>
> **No app (Etapa 8):**
> - O banco do app, com a camada de tradução da Etapa 7, vai em `assets/breviario/breviario.db`.
> - Ele é lido por `src/breviario/repository.ts`.
> - Os tipos TypeScript desse arquivo descrevem as mesmas tabelas que este documento.

## Ideia geral

O banco guarda os ofícios **já montados** pelo motor do Divinum Officium, nas rubricas de 1960. O app não calcula nada de liturgia: para uma data e uma hora, ele busca a lista de blocos e exibe.

Cada texto é guardado **uma única vez**, porque salmos, ordinário e comum se repetem muito. A hierarquia é:

```
office (data, hora) ─► hour (lista de blocos) ─► block (linhas latinas + portuguesas) ─► line (texto + estilos)
         └─► header (festa, classe, comemorações)

day (data) ─► name (título latino + português) — o calendário: festa, classe, cor, comemorações, Vésperas
```

## Tabelas

### `meta`
Pares `key` / `value`:

| key | Exemplo | Significado |
|---|---|---|
| `schema_version` | `2` | versão deste formato |
| `parser_version` | `1` | versão do analisador de HTML |
| `do_commit` | `d6c8066…` | commit do Divinum Officium usado |
| `engine_id` | `d6c8066…+9abdcb88e24a` | commit do DO + resumo dos patches locais (Etapa 6); o cache tem de ter o mesmo valor |
| `do_patches` | `0001-…patch,0002-…patch` | patches locais aplicados ao DO (`tools/breviario/patches/`) |
| `do_version` | `Rubrics 1960 - 1960` | rubricas |
| `hours` | `Matutinum,Laudes,…` | ordem das horas (o índice é o campo `office.hour`) |
| `range_start` / `range_end` | `2025-01-01` / `2045-12-31` | período coberto |
| `built_at` | `2026-11-16T…Z` | quando foi gerado |
| `pt_status_counts` | `{"t":…,"l":…}` | contagem de status (ver abaixo) |

### `office`
| coluna | tipo | |
|---|---|---|
| `date` | TEXT `AAAA-MM-DD` | data civil |
| `hour` | INTEGER 0–7 | 0 Matinas, 1 Laudes, 2 Prima, 3 Terça, 4 Sexta, 5 Noa, 6 Vésperas, 7 Completas |
| `hour_id` | → `hour.id` | conteúdo |
| `header_id` | → `header.id` | cabeçalho |

As **Vésperas de uma data** são as que se rezam naquela tarde. Quando o dia seguinte é festa com Primeiras Vésperas, o motor já entrega as Primeiras Vésperas da festa.

### `header`
`data` é um JSON `{"title": runs, "commemorations": [runs, …]}`. Exemplo:

```json
{"title": [["color-blue", "In Conceptione Immaculata Beatæ Mariæ Virginis ~ I. classis"]],
 "commemorations": [[["i.color-maroon", "Commemoratio:"], ["i", " "], ["i.color-purple", "Feria III infra Hebdomadam II Adventus"]]]}
```

O cabeçalho vem só em latim, como no site. A cor da fonte é a que o DO usa para cada cor litúrgica. Para o nome em português e a cor litúrgica, use a tabela `day` (abaixo). Atenção: o cabeçalho das Vésperas às vezes cita outra comemoração que não a rezada (ex.: 07/12/2026); as comemorações certas estão em `day`, tiradas do próprio texto da hora.

### `hour`
`blocks`: ids de `block` separados por vírgula, na ordem de exibição.

### `block`
Um bloco do ofício (Início, Salmos, Capítulo, Hino, Oração, Conclusão…), igual a uma linha da tabela do site.

| coluna | |
|---|---|
| `la` | ids de `line` (latim), separados por vírgula |
| `pt` | ids de `line` (português), separados por vírgula |
| `pt_status` | um caractere por linha de `pt`, na mesma ordem |

O número de linhas latinas e portuguesas **pode ser diferente**: hinos e leituras nem sempre se dividem igual. O pareamento seguro é **por bloco**. O pareamento linha a linha só deve ser usado quando as duas colunas têm o mesmo número de linhas e os mesmos tipos (`kind`).

### `line`
| coluna | |
|---|---|
| `kind` | tipo da linha, para a interface (ver abaixo) |
| `runs` | JSON: lista de `[estilo, texto]` |

**Estilos** (marcas separadas por ponto; vazio = texto normal):

| marca | Significado | Uso no app |
|---|---|---|
| `red` | vermelho | rubricas e rótulos (℣., ℟., Ant.) — usar a cor de destaque do tema |
| `black` | preto dentro de rubrica vermelha | texto citado dentro da rubrica |
| `b`, `i` | negrito, itálico | |
| `z+2` | capitular grande | primeira letra de oração ou hino |
| `z+1` | título | títulos de bloco ("Psalmi", "Oratio") e capitulares menores |
| `z-1` | nota pequena | ex.: `{ex Proprio Sanctorum}`, `[1]` |
| `z1` | muito pequeno | número de verso (`92:1`) ou rubrica pequena |
| `cross` | sinal da cruz ✠ destacado | |
| `color-*` | outras cores do DO (só no cabeçalho) | |
| `link:<Hora>` | menção a outra hora | ex.: "…nisi Laudes separandæ sint" |

**Tipos (`kind`):** `heading`, `initial` (começa com capitular), `versicle` (℣.), `response` (℟.), `antiphon`, `verse` (verso de salmo numerado), `title` (linha toda em vermelho, ex.: "Psalmus 92"), `rubric` (instrução pequena), `labeled` (rótulo vermelho + texto), `text`.

## Status da tradução (`block.pt_status`)

| código | Significado | O que o app faz |
|---|---|---|
| `t` | traduzido — **ainda não revisado** (Etapa 1) | mostra o português com a marca "em revisão" |
| `l` | a coluna portuguesa contém **latim** (não há tradução) | mostra "tradução pendente" e o latim |
| `m` | misto: rótulo em português, conteúdo latino | igual a `l` |
| `e` | **inglês** colado num arquivo português | **nunca exibir**; tratar como `l` |
| `n` | neutro (números, referências bíblicas, "Te Deum", "Deus", "Amen") | exibir normalmente |
| `r` | **rascunho de tradução feito por IA**, não revisado (só no banco do app, Etapa 7) | mostra o português com a marca "em revisão" / "tradução provisória" |
| `a` | **revisado e aprovado** por revisor humano (só no banco do app, Etapa 7) | mostra o português, sem marca |

### Banco do motor x banco do app (Etapa 7)

São dois arquivos com **o mesmo esquema**:
- `breviario.db` é o banco do motor: a cópia fiel do Divinum Officium, conferida contra o motor por `verify.py`. A coluna portuguesa traz a grafia de Portugal e só os status `t`, `l`, `m`, `e` e `n`.
- `breviario-app.db` é **o que vai para o app**. Ele é gerado por `tools/breviario/traducao/aplicar.py` e muda **só** `block.pt` e `block.pt_status`:
  - o português do DO passa para a ortografia do Brasil;
  - as lacunas que já têm rascunho passam a `r`;
  - as linhas aprovadas na revisão passam a `a`.

Latim, horas, calendário e cabeçalhos são idênticos nos dois bancos, e `tools/breviario/traducao/conferir.py` garante isso.

O banco do app tem estas chaves a mais em `meta`:
- `pt_layer_built_at`
- `pt_layer_drafts` (número de rascunhos)
- `pt_layer_reviews` (número de revisões)
- `pt_orthography`

A revisão foi registrada **no próprio `pt_status`**, como `a`, e não numa tabela separada, como estava previsto. Assim, o app lê um único campo.

## Calendário (Etapa 4)

### `name`
Cada título de celebração, guardado uma vez.

| coluna | |
|---|---|
| `id` | |
| `la` | título latino, como o DO exibe (`In Conceptione Immaculata Beatæ Mariæ Virginis`) |
| `pt` | nome em português do Brasil (`Imaculada Conceição da Bem-aventurada Virgem Maria`), **não revisado**; `NULL` = mostrar o latim |

### `day`
Uma linha por data civil.

| coluna | Exemplo (07/12/2026) | |
|---|---|---|
| `date` | `2026-12-07` | |
| `week` | `Adv2` | semana litúrgica no código do DO |
| `season` | `adventus` | tempo litúrgico (ver abaixo) |
| `office` | `Sancti/12-07` | arquivo do DO do ofício do dia (Matinas a Noa) |
| `title` | → `name.id` | festa do dia |
| `rank_la` | `III. classis` | classe como o DO exibe (`Dies Octavæ I. classis` nas oitavas de Páscoa e Pentecostes) |
| `class` | `3` | classe 1–4 |
| `color` | `white` | cor litúrgica: `white`, `red`, `green`, `violet`, `rose`, `black` |
| `commemorations` | `440` | ids de `name`, separados por vírgula, das comemorações de **Laudes** (vazio = nenhuma) |
| `vespers_kind` | `first` | `first` = Primeiras Vésperas do dia seguinte; `second` = Vésperas do próprio dia |
| `vespers_office` | `Sancti/12-08` | arquivo do DO do ofício das Vésperas |
| `vespers_title` | → `name.id` | festa das Vésperas |
| `vespers_rank_la`, `vespers_color` | `I. classis`, `white` | |
| `vespers_commemorations` | `440` | comemorações de **Vésperas** |
| `vespers_note_la` | `Vespera de sequenti; commemoratio de off. priv. tantum` | observação do DO sobre a concorrência (pode ser vazia) |

As comemorações vêm do **texto** de Laudes e Vésperas ("Commemoratio …"), ou seja, são as que o usuário de fato reza.

**Tempos (`season`)**, um por dia civil, conforme as Rubricas de 1960 (n. 71–77):

| código | pt-BR | período |
|---|---|---|
| `adventus` | Tempo do Advento | 1º domingo do Advento a 24/12 |
| `nativitatis` | Tempo do Natal | 25/12 a 05/01 |
| `epiphaniae` | Tempo da Epifania | 06/01 a 13/01 |
| `post_epiphaniam` | Tempo depois da Epifania | 14/01 ao sábado antes da Septuagésima |
| `septuagesimae` | Tempo da Septuagésima | Septuagésima à terça antes das Cinzas |
| `quadragesimae` | Tempo da Quaresma | Cinzas ao sábado antes do 1º domingo da Paixão |
| `passionis` | Tempo da Paixão | 1º domingo da Paixão ao Sábado Santo |
| `paschale` | Tempo Pascal | Páscoa ao sábado depois de Pentecostes |
| `post_pentecosten` | Tempo depois de Pentecostes | Santíssima Trindade ao sábado antes do Advento |

O mesmo cálculo está em `src/breviario/liturgicalCalendar.ts` (para datas fora do banco ou sem consultá-lo).

**Exemplo — o dia de hoje no calendário:**

```sql
SELECT d.date, n.la, n.pt, d.rank_la, d.color, d.season
FROM day d JOIN name n ON n.id = d.title
WHERE d.date = '2026-12-08';
```

## Exemplo de consulta (Laudes de 08/12/2026)

```sql
SELECT h.blocks, hd.data FROM office o
JOIN hour h ON h.id = o.hour_id JOIN header hd ON hd.id = o.header_id
WHERE o.date = '2026-12-08' AND o.hour = 1;
-- depois, para cada id de bloco:
SELECT la, pt, pt_status FROM block WHERE id = ?;
-- e para cada id de linha:
SELECT kind, runs FROM line WHERE id IN (...);
```
