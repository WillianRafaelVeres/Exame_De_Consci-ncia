# Etapa 2 — Prova de conceito offline

> Objetivo: provar que o motor do Divinum Officium (DO) roda localmente, sem internet, e gera as 8 horas em latim e português nas rubricas de 1960. Também medir tamanho e tempo, para orientar a Etapa 3.
> Data: 16/11/2026. DO no commit `d6c8066` (15/11/2026). Versão litúrgica: `Rubrics 1960 - 1960`.

## 1. Resultado

| Critério | Resultado |
|---|---|
| Motor roda localmente, sem servidor nem Docker | **Sim.** Usa o Perl 5.42 do Git for Windows mais o CGI.pm 5.02 do CPAN |
| Gera as 8 horas para as datas de teste | **Sim.** 4 datas × 8 horas = 32 horas, sem nenhuma mensagem de erro |
| Testes do próprio DO no ambiente local | **274 de 274 passaram** (7 arquivos de teste) |
| Resultado determinístico | **Sim.** Gerei duas vezes: os 32 textos extraídos são idênticos; só muda a data de expiração do cookie no cabeçalho |
| Separar latim e português em blocos | **Sim.** Cada linha da tabela do DO vira um par {latim, português} |
| Detectar inglês escondido na coluna portuguesa | **Sim**, por comparação com a geração em latim e inglês (item 4) |
| Saída idêntica ao site divinumofficium.com | **Não verificado.** O site bloqueia acesso automático (Cloudflare); não tentei contornar. Ver item 6 |
| Tamanho e tempo medidos | **Sim**, com um mês inteiro gerado (item 5) |

**Conclusão:** a abordagem é viável. O motor do DO funciona como "gerador de referência" na fase de build, totalmente offline. A única pendência é a comparação visual com o site, que pode ser feita manualmente (item 6).

## 2. Datas de teste

Escolhidas para cobrir situações diferentes:

| Data | Dia litúrgico | Por quê |
|---|---|---|
| 16/11/2026 (segunda) | Santa Gertrudes, festa de 3ª classe | Dia comum com santo |
| 22/11/2026 (domingo) | Último domingo depois de Pentecostes | Domingo, com leituras bíblicas em Matinas |
| 08/12/2026 (terça) | Imaculada Conceição, 1ª classe, no Advento | Festa de 1ª classe com comemoração do Advento |
| 02/04/2026 | Quinta-feira Santa | Tríduo: estrutura especial (Trevas) |

Conferência rápida do conteúdo: na Imaculada aparecem a antífona *Tota pulchra es, Maria* e a coleta própria (*Deus, qui per immaculátam Vírginis Conceptiónem…*), com a tradução portuguesa ao lado. Nas Laudes e Vésperas aparece a *Commemoratio Feria III infra Hebdomadam II Adventus*, como pedem as rubricas de 1960. A conferência litúrgica completa (comemorações, precedências) é da Etapa 4.

Esse mesmo bloco mostra o problema da tradução no detalhe. Dentro de **um único bloco** português há três idiomas:
- o título "Feria III infra Hebdomadam II Adventus" ficou em **latim**;
- a antífona saiu em **inglês** ("The Lord shall arise upon thee, O Jerusalem…");
- o versículo e a oração estão em **português**.

Por isso, o status de tradução precisa ser marcado por segmento, não por bloco nem por hora.

## 3. Como reproduzir

```bash
tools/breviario/setup_vendor.sh                          # baixa o DO no commit fixo e o CGI.pm (com SHA-256)
tools/breviario/poc/run_hours.sh 12-08-2026 /tmp/saida   # gera as 8 horas de uma data
python -I tools/breviario/poc/extract_pairs.py /tmp/saida/12-08-2026/Laudes.html   # pares latim/português
```

Arquivos desta etapa (só ferramentas, nada no app):
- `tools/breviario/setup_vendor.sh`: prepara `vendor/` (ignorado pelo git).
- `tools/breviario/poc/run_hours.sh`: gera as 8 horas de uma data.
- `tools/breviario/poc/extract_pairs.py`: extrai os pares latim/português do HTML.
- `tools/breviario/poc/detect_fallback.py`: conta as linhas em inglês na coluna portuguesa.
- `tools/breviario/poc/measure_size.py`: mede tamanho e ganho da eliminação de repetições.

## 4. Inglês escondido na coluna portuguesa (amostra das 32 horas)

Método: gerar a mesma hora em latim|inglês. Toda linha da coluna "português" que aparece idêntica na coluna inglesa (e não na latina) é inglês no lugar de português.

| Data | Horas sem inglês | Onde aparece inglês |
|---|---|---|
| 16/11 (Sta. Gertrudes) | 6 de 8 | Matinas 14,1% (invitatório e partes do Comum das Virgens); Completas, só uma referência ("Jer 14:9") |
| 22/11 (domingo) | 6 de 8 | Matinas 8,5% (leitura de Miqueias); Completas, só a referência |
| 08/12 (Imaculada) | 5 de 8 | Matinas 16,8% (leitura do Gênesis); comemoração do Advento nas Laudes e Vésperas; Completas, só a referência |
| 02/04 (Quinta-feira Santa) | 1 de 8 | Matinas 29,8%, Vésperas 16%, Laudes 12,1%, horas menores 4–5% |
| **Total** | | **285 de 4.551 linhas (6,3%)** |

Isso confirma o que a Etapa 1 previa: o que falta são sobretudo **Matinas** (leituras e responsórios) e a **Semana Santa**. O detector também mostrou um falso positivo ("Jer 14:9" é só uma referência bíblica); o filtro será ajustado na Etapa 5.

Limitação: o método detecta inglês, mas não detecta quando o motor cai para o **latim** na coluna portuguesa. A Etapa 3 vai resolver isso registrando a origem de cada bloco direto no motor.

## 5. Tamanho e tempo (dezembro de 2026 inteiro: 31 dias, 248 horas)

| Medida | Valor |
|---|---|
| Tempo de geração | 198 s para 248 horas (cerca de 0,8 s por hora, um processo só) |
| Erros | 0 |
| HTML gerado | 19 MB |
| Texto puro latim + português, sem eliminar repetições | 4,73 MB (156 KB por dia) |
| Blocos únicos (linhas da tabela) | 980 de 2.871, ou 2,33 MB (0,77 MB compactado) |
| Linhas de texto únicas | 12.060 de 73.842, ou **1,03 MB** (0,38 MB compactado) |
| Crescimento dos textos únicos | 0,62 MB na 1ª semana; depois cerca de 0,12 MB por semana |

**O que isso significa para o app:**
- Guardar cada dia pronto, sem eliminar repetições, custaria cerca de **57 MB por ano** de texto. Para muitos anos seria inviável. **Eliminar as repetições é obrigatório.**
- Os textos únicos crescem devagar, porque o saltério e o ordinário se repetem. O teto é o próprio acervo do DO.
- **Estimativa, a confirmar na Etapa 3:** textos únicos de alguns MB por ano coberto (no máximo 10–15 MB no total). A "receita" de cada dia, ou seja, quais blocos em que ordem, também ocupa espaço e precisa de um formato compacto. O formato será definido e medido na Etapa 3.
- **Tempo para gerar muitos anos:** 20 anos são cerca de 58 mil horas, ou 13 h num processo só. Com 6 processos em paralelo, cerca de 2 a 3 horas. Isso roda só no computador de desenvolvimento, nunca no celular.

## 6. Pendência: comparação com o site

O site `divinumofficium.com` responde com uma verificação anti-robô da Cloudflare (HTTP 403, "Just a moment…") a qualquer acesso automático. **Não contornei essa proteção.**

O que garante a fidelidade da cópia local, enquanto isso:
- é o mesmo código e os mesmos dados do repositório oficial, num commit fixo;
- os 274 testes do projeto passam;
- a geração é determinística;
- não há conflito de nomes de arquivo que só diferem por maiúsculas e minúsculas (no Windows isso poderia trocar arquivos; conferido: nenhum).

**Para fechar o critério, sugiro uma conferência manual sua**, que leva uns 5 minutos. Abra no navegador as páginas abaixo e compare com as horas geradas localmente (eu posso abrir os arquivos locais para você):
- [Laudes da Imaculada, 08/12/2026](https://www.divinumofficium.com/cgi-bin/horas/officium.pl?command=prayLaudes&date1=12-08-2026&version=Rubrics%201960%20-%201960&lang1=Latin&lang2=Portugues)
- [Matinas de Sta. Gertrudes, 16/11/2026](https://www.divinumofficium.com/cgi-bin/horas/officium.pl?command=prayMatutinum&date1=11-16-2026&version=Rubrics%201960%20-%201960&lang1=Latin&lang2=Portugues)
- [Vésperas da Quinta-feira Santa, 02/04/2026](https://www.divinumofficium.com/cgi-bin/horas/officium.pl?command=prayVespera&date1=04-02-2026&version=Rubrics%201960%20-%201960&lang1=Latin&lang2=Portugues)

Observação: o site pode estar numa versão um pouco diferente do commit fixado. Pequenas diferenças de texto não indicam erro local. Diferença de **estrutura** (blocos faltando ou trocados) indicaria.

## 7. Decisões para a Etapa 3

1. **Fixar o commit do DO** em cada geração. Hoje: `d6c8066`, em `setup_vendor.sh`.
2. **Registrar a origem de cada bloco direto no motor** (arquivo, seção, idioma de onde veio), e não por comparação de texto. Assim fica claro quando o português caiu para inglês **ou latim**.
3. **Eliminar repetições por segmento** (antífona, salmo, leitura…), não por linha da tabela, que mistura vários elementos.
4. **Gerar em paralelo** e guardar em cache por data, para regenerar só o que mudar.
5. **Período inicial sugerido:** 2025 a 2045. Pode ser ampliado depois.
