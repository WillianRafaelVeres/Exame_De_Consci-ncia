export type RosaryMysteryKey = 'joyful' | 'luminous' | 'sorrowful' | 'glorious';

export interface RosaryDecade {
  title: string;
  reference: string;
  scripture: string;
  scriptureKind: 'citation' | 'summary';
  meditation: string;
}

export const rosaryScriptureCredit = 'Pe. Antônio Pereira de Figueiredo · Editôra das Américas, 1950 · Scriptura, EPUB v1.18';

export interface RosaryMysterySet {
  key: RosaryMysteryKey;
  title: string;
  shortTitle: string;
  days: string;
  sourceNote: string;
  decades: RosaryDecade[];
}

export interface WeekdayOption {
  id: string;
  label: string;
  shortLabel: string;
  dayIndex: number;
}

export interface RosaryIntentionSuggestionGroup {
  theme: string;
  suggestions: string[];
}

export const weekdayOptions: WeekdayOption[] = [
  { id: 'sunday', label: 'Domingo', shortLabel: 'Dom', dayIndex: 0 },
  { id: 'monday', label: 'Segunda-feira', shortLabel: 'Seg', dayIndex: 1 },
  { id: 'tuesday', label: 'Terca-feira', shortLabel: 'Ter', dayIndex: 2 },
  { id: 'wednesday', label: 'Quarta-feira', shortLabel: 'Qua', dayIndex: 3 },
  { id: 'thursday', label: 'Quinta-feira', shortLabel: 'Qui', dayIndex: 4 },
  { id: 'friday', label: 'Sexta-feira', shortLabel: 'Sex', dayIndex: 5 },
  { id: 'saturday', label: 'Sabado', shortLabel: 'Sab', dayIndex: 6 },
];

export const rosaryMysteryByDay: Record<number, RosaryMysteryKey> = {
  0: 'glorious',
  1: 'joyful',
  2: 'sorrowful',
  3: 'glorious',
  4: 'luminous',
  5: 'sorrowful',
  6: 'joyful',
};

export const rosaryMysteries: Record<RosaryMysteryKey, RosaryMysterySet> = {
  joyful: {
    key: 'joyful',
    title: 'Misterios Gozosos',
    shortTitle: 'Gozosos',
    days: 'Segundas-feiras e sabados',
    sourceNote: 'Misterios da infancia de Jesus, contemplados com Maria.',
    decades: [
      {
        title: 'Anunciação a Maria',
        reference: 'Lc 1,30-31',
        scriptureKind: 'citation',
        scripture:
          'Então o anjo lhe disse: Não temas, Maria, pois achaste graça diante de Deus: Eis conceberás no teu ventre, e darás à luz um filho, e pôr-lhe-as o nome de JESUS:',
        meditation:
          'Contemple a humildade de Maria diante da vontade de Deus. Peca a graca de dizer sim sem reservas quando o Senhor chamar.',
      },
      {
        title: 'Visitação de Nossa Senhora a Santa Isabel',
        reference: 'Lc 1,41-42',
        scriptureKind: 'citation',
        scripture:
          'E aconteceu que tanto que Isabel ouviu a saudação de Maria, deu o menino saltos no seu ventre: E Isabel ficou cheia do Espírito Santo. E bradou em alta voz, e disse: Benta és tu entre as mulheres, e bento é o fruto do teu ventre.',
        meditation:
          'Maria leva Cristo a quem precisa. Peca um coracao pronto para servir, visitar, consolar e levar Deus aos outros.',
      },
      {
        title: 'Nascimento de Jesus',
        reference: 'Lc 2,6-7',
        scriptureKind: 'citation',
        scripture:
          'E estando ali aconteceu completarem-se os dias em que havia de dar à luz. E deu à luz a seu filho primogênito, e o enfaixou e o reclinou em uma mangedoura: Porque não havia lugar para eles na estalagem.',
        meditation:
          'O Filho de Deus nasce pobre e escondido. Peca desapego, simplicidade e amor por Jesus presente nas pequenas coisas.',
      },
      {
        title: 'Apresentação do Menino Jesus no Templo',
        reference: 'Lc 2,22',
        scriptureKind: 'citation',
        scripture:
          'E depois que foram concluidos os dias da purificação de Maria, segundo a lei de Moisés, o levaram a Jerusalém, para o apresentarem ao Senhor,',
        meditation:
          'Maria e Jose oferecem Jesus ao Pai. Ofereca tambem sua vida, seus deveres e suas dores como culto agradavel a Deus.',
      },
      {
        title: 'Perda e encontro do Menino Jesus no Templo',
        reference: 'Lc 2,46-47',
        scriptureKind: 'citation',
        scripture:
          'E aconteceu que três dias depois o acharam no templo, assentado no meio dos doutores, ouvindo-os, e fazendo-lhes perguntas. E todos os que o ouviam, estavam pasmados da sua inteligência, e das suas respostas.',
        meditation:
          'Quem perde Jesus precisa procura-lo com todo o coracao. Peca fidelidade para voltar depressa quando se afastar.',
      },
    ],
  },
  luminous: {
    key: 'luminous',
    title: 'Misterios Luminosos',
    shortTitle: 'Luminosos',
    days: 'Quintas-feiras',
    sourceNote: 'Misterios da vida publica de Cristo propostos por Sao Joao Paulo II.',
    decades: [
      {
        title: 'Batismo de Jesus no rio Jordão',
        reference: 'Mt 3,16-17',
        scriptureKind: 'citation',
        scripture:
          'E depois que Jesus foi batizado, saiu logo para fora da água: e eis-que se lhe abriram os céus: e viu ao Espírito de Deus, que descia como pomba, e que vinha sobre ele. E eis uma voz dos céus, que dizia: Este é meu filho amado, no qual tenho posto toda a minha complacência.',
        meditation:
          'Jesus entra nas aguas e revela sua missao. Renove a graca do seu batismo e peca docilidade ao Espirito Santo.',
      },
      {
        title: 'Autorrevelação de Jesus nas Bodas de Caná',
        reference: 'Jo 2,11',
        scriptureKind: 'citation',
        scripture:
          'Por esse milagre deu Jesus principio aos seus em Caná de Galileia: E assim fez que se conhecesse a sua glória, e seus discípulos creram nele.',
        meditation:
          'Maria aponta para Cristo: fazei tudo o que Ele disser. Peca confianca obediente, mesmo quando a hora de Deus parece escondida.',
      },
      {
        title: 'Anúncio do Reino de Deus e convite à conversão',
        reference: 'Mc 1,14-15',
        scriptureKind: 'citation',
        scripture:
          'Mas depois que João foi entregue à prisão, veio Jesus para Galileia, pregando o Evangelho do reino de Deus, e dizendo: Pois que o tempo está cumprido. e se aproximou o reino de Deus: Fazei penitência. e crede no Evangelho.',
        meditation:
          'Cristo chama a conversao agora. Peca coragem para romper com o pecado concreto e crer de verdade no Evangelho.',
      },
      {
        title: 'Transfiguração de Jesus',
        reference: 'Mt 17,2',
        scriptureKind: 'citation',
        scripture:
          'E transfigurou-se diante deles. E o seu rosto ficou refulgente como o sol: E as suas vestiduras se fizeram brancas como a neve.',
        meditation:
          'No monte, Cristo mostra sua gloria antes da cruz. Peca luz para permanecer fiel quando a fe exigir perseveranca.',
      },
      {
        title: 'Instituição da Eucaristia',
        reference: 'Lc 22,19-20',
        scriptureKind: 'citation',
        scripture:
          'Também depois de tomar o pão deu graças: e partiu-o, e deu-lho, dizendo: Este é o meu corpo, que se dá por vós: Fazei-isto em memória de mim. Tomou também da mesma sorte o cálice, depois de cear, dizendo: Este cálice é o Novo Testamento em meu sangue, que será derramado por vós.',
        meditation:
          'Jesus se da como alimento. Peca amor a Missa, reverencia diante do Santissimo Sacramento e fome verdadeira de comunhao.',
      },
    ],
  },
  sorrowful: {
    key: 'sorrowful',
    title: 'Misterios Dolorosos',
    shortTitle: 'Dolorosos',
    days: 'Tercas e sextas-feiras',
    sourceNote: 'Misterios da Paixao do Senhor, contemplados com Maria.',
    decades: [
      {
        title: 'Agonia de Jesus no Horto',
        reference: 'Lc 22,42',
        scriptureKind: 'citation',
        scripture:
          'dizendo: Pai, se é do teu agrado, transfere de mim este cálice: Não se faça contudo a minha vontade, senão a tua.',
        meditation:
          'Contemplamos Jesus que, no Horto das Oliveiras, reza em meio à angústia e confia na vontade do Pai.',
      },
      {
        title: 'Flagelação de Jesus',
        reference: 'Mt 27,26',
        scriptureKind: 'citation',
        scripture:
          'Então lhes soltou a Barrabás: E depois de fazer açoitar a Jesus, entregou-lho para ser crucificado.',
        meditation:
          'Cristo sofre no corpo por amor aos pecadores. Peca pureza, penitencia e dominio dos sentidos.',
      },
      {
        title: 'Coroação de espinhos',
        reference: 'Mt 27,29',
        scriptureKind: 'citation',
        scripture:
          'E tecendo uma coroa de espinhos, lha puseram sobre a cabeça, e na sua mão direita uma cana. E ajoelhando diante dele, o escarneciam, dizendo: Deus te salve, rei dos judeus.',
        meditation:
          'O Rei e humilhado e permanece manso. Peca humildade para abandonar vaidade, soberba e desejo de aparecer.',
      },
      {
        title: 'Jesus carregando a cruz',
        reference: 'Jo 19,17',
        scriptureKind: 'citation',
        scripture:
          'E levando a sua cruz às costas, saiu para aquele lugar que se chama do Calvário, e em hebreu Gólgota:',
        meditation:
          'O Senhor abraca a cruz sem fugir. Peca paciencia para carregar seus deveres e unir seus sofrimentos aos dEle.',
      },
      {
        title: 'Crucifixão e morte de Jesus',
        reference: 'Lc 23,46',
        scriptureKind: 'citation',
        scripture:
          'E Jesus dando um grande brado, disse: Pai, nas tuas mãos encomendo o meu espírito. E dizendo estas palavras, expirou.',
        meditation:
          'Na cruz, Cristo entrega tudo e perdoa. Peca amor maior que o pecado e decisao firme de nao ofende-lo mais.',
      },
    ],
  },
  glorious: {
    key: 'glorious',
    title: 'Misterios Gloriosos',
    shortTitle: 'Gloriosos',
    days: 'Quartas-feiras e domingos',
    sourceNote: 'Misterios da vitoria de Cristo e da esperanca do ceu.',
    decades: [
      {
        title: 'Ressurreição de Jesus',
        reference: 'Mc 16,6',
        scriptureKind: 'citation',
        scripture:
          'Ele lhes disse: Não tenhais pavor, vós buscais a Jesus Nazareno, que foi crucificado. Ele ressurgiu, já não está aqui; eis o lugar onde o depositaram.',
        meditation:
          'Cristo vence a morte. Peca fe viva, esperanca firme e coragem para recomecar depois das quedas.',
      },
      {
        title: 'Ascensão de Jesus ao Céu',
        reference: 'Mc 16,19-20',
        scriptureKind: 'citation',
        scripture:
          'E na realidade o Senhor Jesus, depois de assim lhes haver falado, foi assunto ao Céu, onde está assentado à mão direita de Deus. E eles tendo partido, pregaram em toda a parte, cooperando com eles o Senhor, e confirmando a sua pregação com os milagres que a acompanhavam.',
        meditation:
          'Jesus sobe ao Pai e abre o caminho do ceu. Peca desapego da terra e desejo santo da vida eterna.',
      },
      {
        title: 'Vinda do Espírito Santo',
        reference: 'At 2,3-4',
        scriptureKind: 'citation',
        scripture:
          'E lhes apareceram repartidas umas como línguas de fogo, que repousou sobre cada um deles: E foram todos cheios do Espírito Santo. e começaram a falar em várias línguas, conforme o Espírito Santo lhes concedia que falassem.',
        meditation:
          'O Espirito Santo transforma discipulos medrosos em testemunhas. Peca fortaleza, luz e zelo apostolico.',
      },
      {
        title: 'Assunção de Maria',
        reference: 'Lc 1,48-49',
        scriptureKind: 'summary',
        scripture:
          'Maria proclamou: "Todas as geracoes me chamarao bem-aventurada, porque o Poderoso fez em mim grandes coisas". A Igreja contempla nessa promessa a vitoria de Deus na vida da Mae do Senhor, elevada ao ceu em corpo e alma.',
        meditation:
          'Maria e elevada ao ceu em corpo e alma. Peca pureza, perseveranca e confianca na intercessao da Mae de Deus.',
      },
      {
        title: 'Coroação de Maria no Céu',
        reference: 'Ap 12,1',
        scriptureKind: 'citation',
        scripture:
          'Apareceu outrossim um grande sinal no Céu: Uma mulher vestida do Sol, que tinha a Lua debaixo de seus pés, e uma coroa de doze estrelas sobre a sua cabeça.',
        meditation:
          'Maria reina junto de seu Filho e intercede por nos. Peca fidelidade filial e a graca de chegar ao ceu.',
      },
    ],
  },
};

export const rosaryIntentionSuggestionsByDay: Record<string, RosaryIntentionSuggestionGroup> = {
  sunday: {
    theme: 'Ressurreicao, familia e gratidao',
    suggestions: [
      'Em acao de gracas pela semana que passou',
      'Pela santificacao da minha familia',
      'Pelos que participam da Missa dominical sem fervor',
      'Pelos que perderam a esperanca',
      'Pela perseveranca dos recem-convertidos',
      'Pelos jovens e criancas da familia',
      'Pelos que precisam recomecar depois de uma queda',
      'Pela alegria crista no lar',
    ],
  },
  monday: {
    theme: 'Humildade, vocacao e comeco da semana',
    suggestions: [
      'Para dizer sim a vontade de Deus nesta semana',
      'Pelas vocacoes sacerdotais e religiosas',
      'Pelas maes, gestantes e criancas pequenas',
      'Pelos que precisam de trabalho digno',
      'Pela humildade nas conversas e decisoes',
      'Por uma pessoa que eu preciso visitar ou ajudar',
      'Pelo desapego dos bens e comodidades',
      'Pela fidelidade nos pequenos deveres',
    ],
  },
  tuesday: {
    theme: 'Conversao, penitencia e cura interior',
    suggestions: [
      'Pela conversao dos pecadores',
      'Pela minha conversao concreta neste pecado dominante',
      'Pelos que sofrem ansiedade, tristeza ou solidao',
      'Pelos que guardam ressentimento',
      'Pelos que estao afastados da confissao',
      'Pela pureza dos olhos, palavras e pensamentos',
      'Pelos que sofrem injusticas em silencio',
      'Pelos agonizantes e por uma boa morte',
    ],
  },
  wednesday: {
    theme: 'Esperanca, perseveranca e missao',
    suggestions: [
      'Pela perseveranca na vida de oracao',
      'Pelos catequistas, missionarios e evangelizadores',
      'Pelos que esfriaram na fe',
      'Pelos trabalhadores e estudantes',
      'Pela fortaleza nas tentacoes',
      'Pelos que precisam perdoar e pedir perdao',
      'Pela coragem de testemunhar Cristo',
      'Pela esperanca diante das dificuldades',
    ],
  },
  thursday: {
    theme: 'Santo Padre, Igreja e Eucaristia',
    suggestions: [
      'Pelo Santo Padre e pelas necessidades da Igreja',
      'Pelos bispos, sacerdotes, diaconos e seminaristas',
      'Pelo aumento do amor a Eucaristia',
      'Pelas vocacoes sacerdotais',
      'Pelos ministros e servidores da liturgia',
      'Pelos que nao conhecem Cristo',
      'Pela unidade da Igreja',
      'Em reparacao pelas ofensas ao Santissimo Sacramento',
    ],
  },
  friday: {
    theme: 'Paixao, reparacao e misericordia',
    suggestions: [
      'Em reparacao aos Sagrados Coracoes de Jesus e Maria',
      'Pelos doentes, idosos e pessoas que sofrem sozinhas',
      'Pelos perseguidos por causa da fe',
      'Pelos que carregam cruzes pesadas na familia',
      'Pela libertacao de pecados habituais',
      'Pelos que precisam reconciliar-se com Deus',
      'Pelos que morreram sem preparacao',
      'Pela paciencia e mansidao nas humilhacoes',
    ],
  },
  saturday: {
    theme: 'Nossa Senhora, pureza e almas do purgatorio',
    suggestions: [
      'Pelas almas do purgatorio',
      'Pela consagracao da minha familia a Nossa Senhora',
      'Pela pureza do coracao',
      'Pelos filhos afastados da fe',
      'Pelas mulheres que sofrem em silencio',
      'Pelas criancas em perigo espiritual ou material',
      'Pela fidelidade ao Rosario',
      'Por uma boa morte sob o olhar de Maria',
    ],
  },
};

export const rosaryIntentionSuggestions =
  rosaryIntentionSuggestionsByDay.thursday.suggestions;

export function getRosaryMysteryForDate(date = new Date()): RosaryMysterySet {
  return rosaryMysteries[rosaryMysteryByDay[date.getDay()]];
}

export function getWeekdayForDate(date = new Date()): WeekdayOption {
  return weekdayOptions[date.getDay()];
}

export function getRosarySuggestionGroupForDay(
  dayId: string
): RosaryIntentionSuggestionGroup {
  return (
    rosaryIntentionSuggestionsByDay[dayId] ??
    rosaryIntentionSuggestionsByDay.thursday
  );
}
