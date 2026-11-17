/** Breviário — guia "Como rezar o Breviário" (modo de aprendizado, Etapa 10). Só dados, sem React. */
import { HOUR_GUIDES } from './learn';
import { SEASON_NAMES } from './liturgicalCalendar';
import type { HourIndex } from './repository';

export interface GuideItem {
  term?: string;
  text: string;
}

export interface GuideChapter {
  id: string;
  title: string;
  intro?: string;
  items: GuideItem[];
}

const HOURS = ([0, 1, 2, 3, 4, 5, 6, 7] as HourIndex[]).map((h) => ({
  term: HOUR_GUIDES[h].title,
  text: `${HOUR_GUIDES[h].when} ${HOUR_GUIDES[h].summary}`,
}));

export const GUIDE: GuideChapter[] = [
  {
    id: 'oque',
    title: 'O que é o Breviário',
    items: [
      {
        text:
          'O Ofício Divino é a oração pública da Igreja, que consagra a Deus as horas do dia e da noite com salmos, leituras, hinos e ' +
          'orações. O Breviário Romano é o livro que reúne esses textos.',
      },
      {
        text:
          'Este app traz o Breviário Romano na edição de 1962, segundo as rubricas promulgadas por São João XXIII em 1960 — a forma ' +
          'tradicional do rito romano. O texto oficial é o latim; a tradução portuguesa ajuda a compreender e a rezar.',
      },
      {
        text:
          'Os clérigos têm o dever de rezá-lo. Os leigos podem rezá-lo inteiro ou em parte: muitos começam pelas Laudes, Vésperas e ' +
          'Completas, e acrescentam as outras horas aos poucos.',
      },
    ],
  },
  {
    id: 'horas',
    title: 'As oito horas',
    intro: 'O dia de oração se divide em oito horas canônicas:',
    items: HOURS,
  },
  {
    id: 'montagem',
    title: 'Como uma hora é montada',
    intro: 'No livro impresso, cada hora é composta de partes que estão em lugares diferentes. O app já faz essa montagem.',
    items: [
      { term: 'Ordinário', text: 'As partes fixas, iguais todos os dias (início, conclusão, versículos).' },
      { term: 'Saltério', text: 'Os 150 salmos, distribuídos pelos dias da semana e pelas horas.' },
      { term: 'Próprio do Tempo', text: 'Os textos dos domingos e dias do ano litúrgico (Advento, Natal, Quaresma, Páscoa…).' },
      { term: 'Próprio dos Santos', text: 'Os textos das festas dos santos, dia a dia do calendário.' },
      { term: 'Comum dos Santos', text: 'Textos que servem a vários santos da mesma categoria (mártires, virgens, doutores…).' },
    ],
  },
  {
    id: 'ano',
    title: 'O ano litúrgico',
    intro: 'O calendário de 1962 tem estes tempos:',
    items: Object.values(SEASON_NAMES).map((s) => ({ text: `${s.pt} (${s.la})` })),
  },
  {
    id: 'cores',
    title: 'As cores litúrgicas',
    intro: 'Cada dia tem uma cor, mostrada no cartão do dia:',
    items: [
      { term: 'Branco', text: 'Festas do Senhor, de Nossa Senhora, dos anjos e dos santos que não são mártires; Natal e Páscoa.' },
      { term: 'Vermelho', text: 'Pentecostes, festas da Paixão e da Santa Cruz, apóstolos e mártires.' },
      { term: 'Verde', text: 'Domingos e férias depois da Epifania e depois de Pentecostes.' },
      { term: 'Roxo', text: 'Advento, Septuagésima, Quaresma, Paixão, vigílias e Têmporas: tempos de penitência e espera.' },
      { term: 'Rosa', text: 'Domingos Gaudete (3º do Advento) e Laetare (4º da Quaresma), sinal de alegria no meio da penitência.' },
      { term: 'Preto', text: 'Finados e o Ofício dos Defuntos.' },
    ],
  },
  {
    id: 'classes',
    title: 'Classes, comemorações e Vésperas',
    items: [
      {
        term: 'Classes',
        text:
          'Desde 1960 os dias têm quatro classes. A I classe reúne as maiores solenidades; a IV, as férias comuns. A classe decide ' +
          'o que se reza quando duas celebrações caem no mesmo dia.',
      },
      {
        term: 'Comemoração',
        text:
          'Quando um ofício cede o lugar a outro mais importante, ele não some: é lembrado depois da oração do dia, com sua antífona, ' +
          'versículo e oração. Nos dias de I classe, só se fazem comemorações privilegiadas.',
      },
      {
        term: 'Matinas: 9 ou 3 lições',
        text:
          'Nas festas de I e II classe as Matinas têm três noturnos e nove lições; nos outros dias, inclusive os domingos, três lições.',
      },
      {
        term: 'I Vésperas',
        text:
          'Os domingos e as festas de I classe começam já na tarde da véspera, com as I Vésperas. Por isso, às vezes, as Vésperas de um ' +
          'dia são as da festa do dia seguinte — o app mostra isso na lista das horas.',
      },
      {
        term: 'Sábado de Nossa Senhora',
        text: 'Nos sábados sem outra celebração, reza-se o ofício de Santa Maria no Sábado.',
      },
    ],
  },
  {
    id: 'sinais',
    title: 'Os sinais do livro',
    items: [
      { term: '℣.', text: 'Versículo: a frase dita por quem preside, ou pela primeira voz.' },
      { term: '℟.', text: 'Responsório: a resposta dos demais.' },
      { term: 'Ant.', text: 'Antífona: frase cantada antes e depois de um salmo ou cântico.' },
      { term: '*', text: 'Asterisco: a pausa no meio do versículo do salmo. No responsório, marca a parte que se repete.' },
      { term: '†', text: 'Cruz pequena (flexa): uma pausa breve antes do asterisco, em versículos longos.' },
      { term: '✠', text: 'Sinal da cruz: faz-se o sinal da cruz.' },
      { term: '+', text: 'No início das Matinas e das Completas, faz-se o sinal da cruz sobre os lábios ou o peito.' },
      { term: 'Vermelho', text: 'Rubricas: instruções e títulos. Não se rezam; indicam o que fazer.' },
    ],
  },
  {
    id: 'app',
    title: 'Como usar o app',
    items: [
      { term: 'Bilíngue', text: 'Cada linha latina com a tradução logo abaixo. Também há só Português e só Latim (botão "T" na hora).' },
      { term: 'Modo de aprendizado', text: 'Botão da bússola, na tela de cada hora: mostra o resumo da hora e explica cada parte.' },
      { term: 'Horas rezadas', text: 'No fim de cada hora, marque-a como rezada. A lista do dia mostra quais já foram rezadas.' },
      {
        term: 'Tradução em revisão',
        text:
          'A tradução portuguesa ainda está sendo revisada. Os trechos traduzidos por inteligência artificial aparecem com uma barra ' +
          'na margem. Na dúvida, vale o latim.',
      },
    ],
  },
];
