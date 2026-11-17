/**
 * Breviário — modo de aprendizado (Etapa 10): explica a estrutura do Ofício.
 *
 * Sem dependências de React: classifica cada bloco da hora pela sua primeira linha latina
 * (o título que o próprio Breviário dá: "Incipit", "Hymnus", "Psalmi", "Oratio"…) e traz um texto
 * curto para cada parte, além de um resumo de cada hora. As regras citadas são as das Rubricas de
 * 1960 conferidas na Etapa 6 (docs/breviario/etapa-06-fidelidade.md).
 *
 * Testado por tools/breviario/app/testar_aprendizado.mjs (todas as horas do banco).
 */
import type { Block, HourIndex } from './repository';

export type SectionKey =
  | 'incipit' | 'invitatorio' | 'hino' | 'salmodia' | 'noturno' | 'licoes' | 'matinas_fim'
  | 'capitulo_hino' | 'capitulo_responsorio' | 'leitura_breve' | 'versus_loco'
  | 'benedictus' | 'magnificat' | 'nunc_dimittis' | 'preces' | 'preces_omitidas' | 'oracao' | 'conclusao'
  | 'martirologio' | 'oficio_capitulo' | 'completas_inicio' | 'antifona_final';

export interface Section {
  title: string;
  text: string;
}

export const SECTIONS: Record<SectionKey, Section> = {
  incipit: {
    title: 'Início',
    text:
      'Toda hora começa pedindo o auxílio de Deus — "Deus, vinde em meu auxílio" — com o sinal da cruz, e o Glória ao Pai. ' +
      'Nas Matinas, antes disso, vem "Abri, Senhor, os meus lábios". Depois diz-se Aleluia; da Septuagésima à Páscoa, em seu lugar, ' +
      '"Louvor a Vós, Senhor, Rei da eterna glória".',
  },
  invitatorio: {
    title: 'Invitatório',
    text:
      'Convite ao louvor que abre o dia de oração. O Salmo 94 ("Vinde, exultemos no Senhor") é rezado entre as repetições de uma ' +
      'antífona, que muda conforme o dia ou a festa.',
  },
  hino: {
    title: 'Hino',
    text:
      'Poema antigo, em versos, próprio de cada hora, tempo ou festa. Termina sempre com uma estrofe de louvor à Santíssima Trindade. ' +
      'No Tríduo Sacro, os hinos são omitidos.',
  },
  salmodia: {
    title: 'Salmos',
    text:
      'O coração do Ofício: os 150 salmos são rezados ao longo da semana. Cada salmo, ou grupo de salmos, vem entre uma antífona, que dá ' +
      'o tom do dia ou da festa e se diz inteira no fim. Todo salmo termina com o Glória ao Pai (menos no Tríduo Sacro). O asterisco (*) ' +
      'marca a pausa no meio de cada versículo; a cruz (†), uma pausa menor antes dela.',
  },
  noturno: {
    title: 'Noturnos',
    text:
      'As Matinas se dividem em noturnos, cada um com seus salmos e suas lições. Nas festas de I e II classe, no Tríduo Sacro, em 1º de ' +
      'janeiro e em Finados há três noturnos e nove lições; nos outros dias, inclusive os domingos, as lições são três.',
  },
  licoes: {
    title: 'Lições',
    text:
      'As leituras das Matinas. Antes delas, reza-se o Pai-Nosso em silêncio e uma absolvição; antes de cada lição, pede-se a bênção ' +
      '("Dignai-Vos, Senhor, dar a bênção"). Em geral, as primeiras lições são da Sagrada Escritura, lida de forma contínua ao longo do ano; ' +
      'nas festas, o segundo noturno traz a vida do santo ou um sermão dos Padres, e o terceiro, uma homilia sobre o Evangelho do dia. ' +
      'Cada lição termina com "E Vós, Senhor, tende misericórdia de nós" e é seguida de um responsório. Nas festas, nos domingos ' +
      '(menos os do Advento e da Septuagésima até Ramos) e nos tempos do Natal e da Páscoa, a última lição é seguida do Te Deum.',
  },
  matinas_fim: {
    title: 'Fim das Matinas',
    text:
      'Quando as Laudes são rezadas logo em seguida, as Matinas terminam aqui e passa-se diretamente às Laudes. O restante só se diz ' +
      'quando as Laudes ficam para depois.',
  },
  capitulo_hino: {
    title: 'Capítulo, hino e versículo',
    text:
      'O capítulo é uma leitura bíblica muito breve, a que se responde "Graças a Deus". Segue o hino da hora e um versículo com sua ' +
      'resposta (℣. e ℟.), que preparam o cântico do Evangelho.',
  },
  capitulo_responsorio: {
    title: 'Capítulo, responsório breve e versículo',
    text:
      'Leitura bíblica curta, seguida de um responsório breve: uma frase dita e repetida, alternando entre quem preside e os demais, ' +
      'com o Glória ao Pai. Fecha com um versículo e sua resposta.',
  },
  leitura_breve: {
    title: 'Leitura breve',
    text:
      'Em Prima e em Completas há uma leitura bíblica curta. Nas Completas ela abre a hora ("Irmãos: sede sóbrios e vigiai"); em Prima, ' +
      'encerra a hora antes da bênção.',
  },
  versus_loco: {
    title: 'Versículo no lugar do capítulo',
    text:
      'No Tríduo Sacro o Ofício é despojado: sem hinos, sem capítulo e sem Glória ao Pai. No lugar do capítulo diz-se apenas um ' +
      'versículo ("Cristo fez-se obediente por nós até a morte…"), que cresce dia após dia.',
  },
  benedictus: {
    title: 'Cântico de Zacarias (Benedictus)',
    text:
      'O ponto alto das Laudes: o cântico de Zacarias pelo nascimento de São João Batista (Lc 1,68-79), entre uma antífona própria do dia. ' +
      'Ao começá-lo, faz-se o sinal da cruz.',
  },
  magnificat: {
    title: 'Cântico de Maria (Magnificat)',
    text:
      'O ponto alto das Vésperas: o cântico de Nossa Senhora na visita a Santa Isabel (Lc 1,46-55), entre uma antífona própria do dia. ' +
      'Ao começá-lo, faz-se o sinal da cruz.',
  },
  nunc_dimittis: {
    title: 'Cântico de Simeão (Nunc dimittis)',
    text:
      'O cântico do velho Simeão ao receber o Menino Jesus no Templo (Lc 2,29-32), com a antífona "Salvai-nos, Senhor, quando ' +
      'vigiamos…". É a oração de quem entrega o dia nas mãos de Deus.',
  },
  preces: {
    title: 'Preces',
    text:
      'Súplicas tradicionalmente rezadas de joelhos. Pelas Rubricas de 1960, dizem-se só no ofício do Tempo: nas Laudes e nas Vésperas ' +
      'das quartas e sextas-feiras do Advento, da Quaresma e da Paixão e das Têmporas de setembro, e nas Laudes dos sábados das Têmporas.',
  },
  preces_omitidas: {
    title: 'Preces (omitidas hoje)',
    text:
      'O livro indica o lugar das preces, mas hoje elas não se rezam. Pelas Rubricas de 1960, dizem-se só no ofício do Tempo, nas ' +
      'quartas e sextas-feiras do Advento, da Quaresma e da Paixão e nas Têmporas.',
  },
  oracao: {
    title: 'Oração',
    text:
      'A oração (coleta) do dia, quase sempre a mesma da Missa. Se houver comemorações — de um santo ou de um dia litúrgico que cede o ' +
      'lugar —, seguem-se a antífona, o versículo e a oração de cada uma.',
  },
  conclusao: {
    title: 'Conclusão',
    text:
      'Versículos de despedida — "Bendigamos ao Senhor. Graças a Deus." — e a prece pelos fiéis defuntos: "As almas dos fiéis, pela ' +
      'misericórdia de Deus, descansem em paz."',
  },
  martirologio: {
    title: 'Martirológio',
    text:
      'Em Prima lê-se o Martirológio Romano: o anúncio dos santos e mártires celebrados pela Igreja, começando pela data do dia ' +
      'seguinte e pela fase da lua. Termina com "Preciosa aos olhos do Senhor é a morte dos seus santos".',
  },
  oficio_capitulo: {
    title: 'Ofício do Capítulo',
    text:
      'A parte final de Prima, que nos mosteiros se rezava na sala do capítulo: a consagração do trabalho do dia a Deus ("Dignai-Vos, ' +
      'Senhor Deus, dirigir e santificar…"), a leitura breve e a bênção.',
  },
  completas_inicio: {
    title: 'Exame e Confiteor',
    text:
      'Depois da leitura breve, pede-se o auxílio de Deus e faz-se o exame de consciência em silêncio (Pai-Nosso). Segue o Confiteor, ' +
      'a confissão geral dos pecados, com a absolvição.',
  },
  antifona_final: {
    title: 'Antífona final de Nossa Senhora',
    text:
      'O dia termina com uma antífona a Nossa Senhora, que muda com o tempo: Alma Redemptoris Mater (do Advento até 2 de fevereiro), ' +
      'Ave Regina caelorum (até a Semana Santa), Regina caeli (no Tempo Pascal) e Salve Regina (de Pentecostes ao Advento). ' +
      'No Tríduo Sacro e em Finados as Completas são próprias e não a têm.',
  },
};

export interface HourGuide {
  title: string;
  when: string;
  summary: string;
  parts: string[];
}

export const HOUR_GUIDES: Record<HourIndex, HourGuide> = {
  0: {
    title: 'Matinas',
    when: 'Noite ou madrugada. Pode ser antecipada para a tarde do dia anterior.',
    summary: 'A hora mais longa: salmos e leituras da Escritura, dos Padres e da vida dos santos.',
    parts: ['Início', 'Invitatório (Salmo 94)', 'Hino', 'Noturnos: salmos com antífonas', 'Lições com responsórios', 'Te Deum (nas festas)', 'Oração e conclusão'],
  },
  1: {
    title: 'Laudes',
    when: 'Ao amanhecer.',
    summary: 'O louvor da manhã, que celebra a Ressurreição de Cristo, a verdadeira luz.',
    parts: ['Início', 'Salmos com antífonas (o quarto é um cântico do Antigo Testamento)', 'Capítulo, hino e versículo', 'Benedictus', 'Preces (em alguns dias)', 'Oração e comemorações', 'Conclusão'],
  },
  2: {
    title: 'Prima',
    when: 'No começo do dia de trabalho.',
    summary: 'Oferece a Deus o dia que começa.',
    parts: ['Início', 'Hino', 'Salmos com antífona', 'Capítulo, responsório breve e versículo', 'Oração', 'Martirológio', 'Ofício do Capítulo e leitura breve', 'Bênção'],
  },
  3: {
    title: 'Terça',
    when: 'Meio da manhã (por volta das 9 horas).',
    summary: 'Hora menor que recorda a descida do Espírito Santo sobre os Apóstolos.',
    parts: ['Início', 'Hino', 'Salmos com antífona', 'Capítulo, responsório breve e versículo', 'Oração', 'Conclusão'],
  },
  4: {
    title: 'Sexta',
    when: 'Meio-dia.',
    summary: 'Hora menor que recorda Cristo pregado na Cruz e as trevas que cobriram a terra ao meio-dia.',
    parts: ['Início', 'Hino', 'Salmos com antífona', 'Capítulo, responsório breve e versículo', 'Oração', 'Conclusão'],
  },
  5: {
    title: 'Noa',
    when: 'Meio da tarde (por volta das 15 horas).',
    summary: 'Hora menor que recorda a morte de Cristo na Cruz.',
    parts: ['Início', 'Hino', 'Salmos com antífona', 'Capítulo, responsório breve e versículo', 'Oração', 'Conclusão'],
  },
  6: {
    title: 'Vésperas',
    when: 'Ao entardecer.',
    summary:
      'O sacrifício de louvor da tarde. Nas festas maiores, as Vésperas da véspera já são da festa (I Vésperas); por isso, às vezes, ' +
      'as Vésperas de um dia são as do dia seguinte.',
    parts: ['Início', 'Salmos com antífonas', 'Capítulo, hino e versículo', 'Magnificat', 'Preces (em alguns dias)', 'Oração e comemorações', 'Conclusão'],
  },
  7: {
    title: 'Completas',
    when: 'Antes do repouso da noite.',
    summary: 'Completa o dia: exame de consciência, confiança em Deus e entrega a Nossa Senhora.',
    parts: ['Bênção e leitura breve', 'Exame de consciência e Confiteor', 'Salmos com antífona', 'Hino', 'Capítulo, responsório breve e versículo', 'Nunc dimittis', 'Oração e bênção', 'Antífona final de Nossa Senhora'],
  },
};

const RULES: [RegExp, SectionKey][] = [
  [/^Incipit\b/, 'incipit'],
  [/^Invitatorium\b/, 'invitatorio'],
  [/^Hymnus\b/, 'hino'],
  [/^Psalmi\b/, 'salmodia'],
  [/^Psalmus\b/, 'salmodia'],
  [/^Nocturnus\b/, 'noturno'],
  [/^Lectio \d/, 'licoes'],
  [/^℣\. Iube,? D[oó]mine,? bened/i, 'licoes'],
  [/^Pater Noster dicitur secreto/, 'licoes'],
  [/^Reliqua omittuntur/, 'matinas_fim'],
  [/^Capitulum Hymnus Versus/, 'capitulo_hino'],
  [/^Capitulum Responsorium Versus/, 'capitulo_responsorio'],
  [/^Lectio brevis/, 'leitura_breve'],
  [/^Versus \(In loco Capituli\)/, 'versus_loco'],
  [/^Canticum: Benedictus/, 'benedictus'],
  [/^Canticum: Magnificat/, 'magnificat'],
  [/^Canticum: Nunc dimittis/, 'nunc_dimittis'],
  [/^Preces\b.*omitt/, 'preces_omitidas'],
  [/^Preces\b/, 'preces'],
  [/^Oratio\b/, 'oracao'],
  [/^Conclusio\b/, 'conclusao'],
  [/^Martyrologium\b/, 'martirologio'],
  [/^De Officio Capituli/, 'oficio_capitulo'],
  [/^℣\. Pretiósa in conspéctu/, 'oficio_capitulo'],
  [/^℣\. Adiutórium nostrum/, 'completas_inicio'],
  [/^Antiphona finalis/, 'antifona_final'],
];

/** A parte do Ofício a que o bloco pertence (pela primeira linha latina), ou null. */
export function sectionOf(block: Block): SectionKey | null {
  const first = block.la[0];
  if (!first) return null;
  const text = first.runs.map((r) => r[1]).join('').trim();
  for (const [re, key] of RULES) if (re.test(text)) return key;
  // Matinas: os blocos de cada salmo começam pela antífona
  if (first.kind === 'antiphon') return 'salmodia';
  return null;
}

/**
 * Para cada bloco da hora, a explicação a mostrar antes dele no modo de aprendizado: só na
 * primeira vez que cada parte aparece na hora, para não repetir.
 */
export function learningNotes(blocks: Block[]): (SectionKey | null)[] {
  const seen = new Set<SectionKey>();
  return blocks.map((b) => {
    const key = sectionOf(b);
    if (!key || seen.has(key)) return null;
    seen.add(key);
    return key;
  });
}
