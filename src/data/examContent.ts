import { QuestionAudience, SinSourceType } from '../types';

/**
 * Fonte única do conteúdo do exame de consciência.
 *
 * Regras de conteúdo:
 * - Toda pergunta é escrita no sentido da FALTA: marcar = "isso aconteceu".
 *   O texto marcado vira o registro levado à confissão.
 * - Cada falta existe uma única vez, no mandamento que é a sua "casa".
 * - `roots` liga a falta aos pecados capitais de onde ela costuma nascer.
 *   As telas dos pecados capitais mostram essas faltas como raízes, em vez
 *   de perguntar de novo pelos mesmos atos.
 * - As perguntas próprias dos pecados capitais tratam só de motivações e
 *   disposições interiores que não estão em nenhum mandamento.
 */

export type CapitalSinId =
  | 'pride'
  | 'greed'
  | 'lust'
  | 'wrath'
  | 'gluttony'
  | 'envy'
  | 'sloth';

export interface ExamQuestion {
  id: string;
  text: string;
  roots?: CapitalSinId[];
  /**
   * Matéria grave. Só é pecado mortal com pleno conhecimento e consentimento
   * deliberado; o app apenas sinaliza e lembra de levar à confissão.
   */
  grave?: boolean;
  /** Palavra pastoral mostrada junto da pergunta. */
  hint?: { text: string; show: 'always' | 'checked' };
  /** Só para quem tem este estado de vida (ou filhos). Sem isso, vale para todos. */
  audience?: QuestionAudience[];
}

export interface ExamSource {
  id: string;
  type: SinSourceType;
  title: string;
  subtitle: string;
  explanation: string;
  virtue: string;
  questions: ExamQuestion[];
  howToImprove: string[];
  /** Só nos pecados capitais: qual raiz esta tela representa. */
  rootId?: CapitalSinId;
  /** Resumo do que este ponto examina, usado no exame diário rápido. */
  summary?: string;
}

export const heavenReflectionIntro =
  'Antes de procurar faltas isoladas, coloque-se diante de Deus como quem poderia ser chamado hoje. O céu não é uma ideia distante: é a comunhão eterna com Aquele que me criou, me redimiu e me espera. Se este dia fosse apresentado agora ao Senhor, que amor verdadeiro Ele encontraria em mim? Que escolhas mostrariam que eu preferi Deus acima de tudo? E que apegos revelariam que vivi como se a eternidade não existisse?';

export const gratitudeReflections = [
  'Por qual graça concreta de hoje devo agradecer antes de pedir perdão?',
  'Se Deus me chamasse agora, eu iria ao encontro dEle com amor filial ou com o coração preso a outras coisas?',
  'Que bem recebi hoje sem merecer e talvez tratei como se fosse obrigação de Deus?',
  'Em que momento Deus me deu uma oportunidade real de conversão?',
  'O que fiz hoje que poderia ser oferecido a Deus como sinal de amor?',
  'Houve alguma pessoa, correção ou dificuldade pela qual Deus tentou me salvar de mim mesmo?',
  'Que escolha de hoje me aproximou do céu? Que escolha me afastou?',
  'Se eu tivesse de responder agora pelo meu dia, qual seria minha maior gratidão e minha maior dor?',
];

export const commandmentExam: ExamSource[] = [
  {
    id: 'commandment_1',
    type: 'commandment',
    title: '1º Mandamento',
    summary: 'Oração, fé, confiança e o primeiro lugar de Deus',
    subtitle: 'Amar a Deus sobre todas as coisas',
    explanation:
      'Olhe para o centro do seu dia: Deus foi amado como Senhor, ou recebeu apenas o tempo que sobrou?',
    virtue: 'fé, esperança, caridade e adoração',
    questions: [
      { id: 'c1_sem_tempo', text: 'Deixei de reservar um tempo real para Deus?', roots: ['sloth'] },
      { id: 'c1_deixei_rezar', text: 'Deixei de rezar sem motivo justo?', roots: ['sloth'] },
      { id: 'c1_reza_distraida', text: 'Rezei de modo apressado ou distraído por descuido?', roots: ['sloth'] },
      { id: 'c1_telas', text: 'Troquei oração, silêncio ou leitura espiritual por redes sociais e distrações?', roots: ['sloth'] },
      { id: 'c1_idolos', text: 'Coloquei dinheiro, trabalho ou lazer acima de Deus?', roots: ['greed'] },
      { id: 'c1_indiferenca', text: 'Vivi como se Deus não existisse ou não importasse?', roots: ['sloth'] },
      { id: 'c1_autossuficiencia', text: 'Confiei mais em mim ou nas criaturas do que em Deus diante das dificuldades?', roots: ['pride'] },
      { id: 'c1_revolta', text: 'Reclamei ou me revoltei contra Deus e a Sua vontade?', roots: ['pride'] },
      { id: 'c1_duvida', text: 'Alimentei dúvidas contra a fé sem procurar resposta sincera?' },
      { id: 'c1_negar_fe', text: 'Neguei a fé ou rejeitei de propósito uma verdade ensinada pela Igreja?', roots: ['pride'], grave: true },
      { id: 'c1_desespero', text: 'Desesperei da misericórdia de Deus, achando que não tenho perdão?' },
      { id: 'c1_presuncao', text: 'Pequei contando com o perdão de Deus, sem intenção real de mudar?', roots: ['pride'] },
      { id: 'c1_vergonha_fe', text: 'Tive vergonha de mostrar minha fé?', roots: ['pride'] },
      { id: 'c1_ocultismo', text: 'Pratiquei superstição, simpatias, horóscopo, tarô, espiritismo ou outras práticas de ocultismo?', grave: true },
      { id: 'c1_ajuda_espiritual', text: 'Deixei de buscar ajuda espiritual quando precisava?', roots: ['pride'] },
      { id: 'c1_votos', text: 'Fui infiel aos votos, promessas ou compromissos da minha consagração?', audience: ['consecrated'] },
      { id: 'c1_oficio', text: 'Descuidei da Liturgia das Horas ou das orações próprias do meu estado?', roots: ['sloth'], audience: ['consecrated'] },
    ],
    howToImprove: [
      'Reservar um horário breve e fixo de oração.',
      'Começar o dia oferecendo tudo a Deus.',
      'Procurar direção espiritual quando houver confusão.',
    ],
  },
  {
    id: 'commandment_2',
    type: 'commandment',
    title: '2º Mandamento',
    summary: 'Respeito ao nome de Deus, juramentos e promessas',
    subtitle: 'Não tomar seu santo nome em vão',
    explanation: 'Examine o respeito ao nome de Deus e às coisas santas.',
    virtue: 'reverência e santo temor',
    questions: [
      { id: 'c2_nome_vao', text: 'Usei o nome de Deus, de Jesus ou de Maria sem respeito, por hábito ou por raiva?', roots: ['wrath'] },
      { id: 'c2_blasfemia', text: 'Blasfemei ou disse palavras ofensivas contra Deus?', roots: ['wrath'], grave: true },
      { id: 'c2_desprezo', text: 'Falei com desprezo da Igreja, dos santos ou das coisas sagradas?', roots: ['pride'] },
      { id: 'c2_piadas', text: 'Fiz piadas ou ironias com coisas sagradas?' },
      { id: 'c2_pragas', text: 'Roguei pragas contra alguém?', roots: ['wrath'] },
      { id: 'c2_perjurio', text: 'Jurei em nome de Deus algo que era falso?', grave: true },
      { id: 'c2_juramento', text: 'Jurei sem necessidade, por hábito ou por pouca coisa?' },
      { id: 'c2_promessa', text: 'Fiz promessa a Deus sem intenção de cumprir, ou deixei de cumprir uma promessa feita?' },
    ],
    howToImprove: [
      'Fazer um pequeno ato de reparação.',
      'Evitar palavras religiosas usadas como vício de linguagem.',
      'Cultivar silêncio e respeito nas coisas santas.',
    ],
  },
  {
    id: 'commandment_3',
    type: 'commandment',
    title: '3º Mandamento',
    summary: 'A Missa e o domingo',
    subtitle: 'Guardar domingos e festas',
    explanation:
      'Examine se o dia do Senhor foi vivido como encontro com Deus, e não apenas como descanso ou rotina. Pense no último domingo ou dia santo.',
    virtue: 'culto, gratidão e descanso ordenado',
    questions: [
      { id: 'c3_faltei_missa', text: 'Faltei à Missa de domingo ou de dia santo sem motivo grave?', roots: ['sloth'], grave: true },
      { id: 'c3_atraso', text: 'Cheguei atrasado ou saí antes da Missa por culpa minha?', roots: ['sloth'] },
      { id: 'c3_distracao', text: 'Fiquei distraído de propósito na Missa, inclusive com o celular?', roots: ['sloth'] },
      { id: 'c3_sacrilegio', text: 'Comunguei consciente de um pecado grave, sem ter me confessado?', grave: true },
      { id: 'c3_preparacao', text: 'Comunguei sem preparação ou sem guardar o jejum de uma hora antes da Comunhão?', roots: ['sloth'] },
      { id: 'c3_domingo_comum', text: 'Fiz do domingo um dia igual aos outros, sem tempo para Deus, para a família e para o descanso?', roots: ['sloth'] },
      { id: 'c3_trabalho', text: 'Trabalhei ou fiz outros trabalharem no domingo sem necessidade?', roots: ['greed'] },
    ],
    howToImprove: [
      'Preparar a Missa com antecedência.',
      'Guardar um tempo do domingo para oração e família.',
      'Evitar celular desnecessário na igreja.',
    ],
  },
  {
    id: 'commandment_4',
    type: 'commandment',
    title: '4º Mandamento',
    summary: 'Família, pais, filhos e autoridades',
    subtitle: 'Honrar pai e mãe',
    explanation:
      'Examine a caridade concreta com família, autoridades legítimas e pessoas confiadas aos seus cuidados.',
    virtue: 'gratidão, obediência justa e responsabilidade',
    questions: [
      { id: 'c4_desrespeito', text: 'Fui desrespeitoso ou grosseiro com meus pais?', roots: ['pride', 'wrath'] },
      { id: 'c4_ingratidao', text: 'Fui ingrato com meus pais e com quem me educou?', roots: ['pride'] },
      { id: 'c4_impaciencia', text: 'Fui impaciente ou duro em casa?', roots: ['wrath'] },
      { id: 'c4_deveres', text: 'Fugi dos meus deveres e responsabilidades em casa?', roots: ['sloth'] },
      { id: 'c4_ausente', text: 'Estive ausente em casa, mesmo estando fisicamente presente?', roots: ['sloth'] },
      { id: 'c4_dependentes', text: 'Negligenciei o cuidado, a atenção ou a formação de quem depende de mim?', roots: ['sloth'] },
      { id: 'c4_idosos', text: 'Negligenciei pais idosos ou doentes que precisam de mim?', roots: ['sloth'] },
      { id: 'c4_conjuge', text: 'Descuidei do meu cônjuge, sem tempo, carinho ou diálogo?', roots: ['sloth'], audience: ['married'] },
      { id: 'c4_filhos_fe', text: 'Descuidei da educação dos meus filhos na fé?', roots: ['sloth'], audience: ['parent'] },
      { id: 'c4_corrigir_filhos', text: 'Deixei de corrigir meus filhos quando era preciso?', roots: ['sloth'], audience: ['parent'] },
      { id: 'c4_desobediencia', text: 'Desobedeci a pais ou autoridades legítimas sem motivo justo?', roots: ['pride'] },
      { id: 'c4_autoridades', text: 'Faltei com respeito a professores, chefes ou outras autoridades?', roots: ['pride'] },
      { id: 'c4_civicos', text: 'Descuidei dos meus deveres de cidadão, como votar com consciência?' },
      { id: 'c4_mau_exemplo', text: 'Dei mau exemplo em casa?' },
    ],
    howToImprove: [
      'Pedir perdão rapidamente.',
      'Fazer um serviço concreto em casa.',
      'Rezar por familiares difíceis.',
    ],
  },
  {
    id: 'commandment_5',
    type: 'commandment',
    title: '5º Mandamento',
    summary: 'Ira, rancor, violência e cuidado com a vida',
    subtitle: 'Não matar',
    explanation: 'Examine ira, rancor, violência, escândalo e o cuidado com a vida.',
    virtue: 'mansidão, paciência e misericórdia',
    questions: [
      { id: 'c5_rancor', text: 'Guardei ódio ou rancor contra alguém?', roots: ['wrath'] },
      { id: 'c5_vinganca', text: 'Desejei mal ou alimentei vingança contra alguém?', roots: ['wrath'] },
      { id: 'c5_perdao', text: 'Recusei perdoar ou me reconciliar?', roots: ['wrath', 'pride'] },
      { id: 'c5_humilhacao', text: 'Ofendi ou humilhei alguém?', roots: ['wrath', 'pride'] },
      { id: 'c5_palavras', text: 'Fui agressivo nas palavras ou gritei com alguém?', roots: ['wrath'] },
      { id: 'c5_violencia', text: 'Fui violento em atitudes ou gestos?', roots: ['wrath'] },
      { id: 'c5_controle', text: 'No namoro, manipulei, controlei ou fui possessivo com a outra pessoa?', roots: ['pride'], audience: ['dating'] },
      { id: 'c5_indiferenca', text: 'Fui cruel ou indiferente ao sofrimento alheio?' },
      { id: 'c5_escandalo', text: 'Levei alguém a pecar com minhas palavras ou meu exemplo?' },
      { id: 'c5_cooperacao', text: 'Ajudei, incentivei ou acobertei o pecado grave de outra pessoa?' },
      {
        id: 'c5_aborto',
        text: 'Fiz, procurei, aconselhei ou ajudei alguém a fazer um aborto?',
        grave: true,
        hint: {
          text: 'Deus perdoa também este pecado. Qualquer sacerdote pode absolvê-lo na confissão.',
          show: 'checked',
        },
      },
      { id: 'c5_eutanasia', text: 'Apoiei, pedi ou colaborei com eutanásia ou suicídio assistido?', grave: true },
      { id: 'c5_drogas', text: 'Usei drogas?', roots: ['gluttony'], grave: true },
      { id: 'c5_embriaguez', text: 'Bebi até me embriagar?', roots: ['gluttony'], grave: true },
      { id: 'c5_perigo', text: 'Coloquei a mim ou a outros em perigo, por exemplo dirigindo com imprudência ou depois de beber?' },
      {
        id: 'c5_saude',
        text: 'Descuidei da minha saúde ou tive comportamentos autodestrutivos?',
        hint: {
          text: 'Se você está pensando em se machucar ou em tirar a própria vida, não fique sozinho: ligue 188 (CVV, gratuito, 24 horas) ou procure alguém de confiança.',
          show: 'always',
        },
      },
    ],
    howToImprove: [
      'Calar antes de responder com raiva.',
      'Rezar por quem irrita.',
      'Reparar uma palavra dura.',
    ],
  },
  {
    id: 'commandment_6',
    type: 'commandment',
    title: '6º Mandamento',
    summary: 'Castidade nos atos, nas palavras e nas ocasiões',
    subtitle: 'Não pecar contra a castidade',
    explanation:
      'Examine os atos, as palavras e as ocasiões. Pensamentos, olhares e desejos interiores ficam no 9º mandamento.',
    virtue: 'castidade e domínio de si',
    questions: [
      { id: 'c6_pornografia', text: 'Procurei pornografia ou conteúdo impuro?', roots: ['lust'], grave: true },
      { id: 'c6_masturbacao', text: 'Pratiquei masturbação?', roots: ['lust'], grave: true },
      { id: 'c6_atos', text: 'Tive relações ou atos sexuais fora do matrimônio?', roots: ['lust'], grave: true },
      { id: 'c6_contracepcao', text: 'Usei métodos contraceptivos ou fiz esterilização voluntária?', roots: ['lust'], grave: true, audience: ['married'] },
      { id: 'c6_intimidade_conjugal', text: 'Neguei ao meu cônjuge, sem motivo justo, a intimidade conjugal?', audience: ['married'] },
      { id: 'c6_nudes', text: 'Enviei, pedi ou guardei fotos ou vídeos íntimos (nudes)?', roots: ['lust'], grave: true },
      { id: 'c6_ocasiao', text: 'Busquei a ocasião de pecado ou deixei de fugir dela?', roots: ['lust'] },
      { id: 'c6_redes', text: 'Usei redes sociais ou o celular de modo perigoso para a pureza?', roots: ['lust'] },
      { id: 'c6_namoro', text: 'Fui imprudente nos limites do namoro ou noivado?', roots: ['lust'], audience: ['dating'] },
      { id: 'c6_objeto', text: 'Tratei alguém como objeto de prazer?', roots: ['lust'] },
      { id: 'c6_palavras', text: 'Falei ou fiz piadas de conotação sexual?', roots: ['lust'] },
      { id: 'c6_modestia', text: 'Fui descuidado com a modéstia?', roots: ['lust', 'pride'] },
    ],
    howToImprove: [
      'Remover uma ocasião próxima concreta.',
      'Evitar celular em horário perigoso.',
      'Recorrer logo à oração na tentação.',
    ],
  },
  {
    id: 'commandment_7',
    type: 'commandment',
    title: '7º Mandamento',
    summary: 'Honestidade com bens, dinheiro e trabalho',
    subtitle: 'Não furtar',
    explanation:
      'Examine justiça, honestidade, bens, dinheiro, trabalho, ajuda ao necessitado e qualquer restituição que seja devida.',
    virtue: 'justiça, honestidade e restituição',
    questions: [
      { id: 'c7_furto', text: 'Peguei ou usei algo que não era meu, mesmo de pouco valor?', roots: ['greed'] },
      { id: 'c7_engano', text: 'Enganei ou fui desonesto com alguém em negócio, compra ou venda?', roots: ['greed'] },
      { id: 'c7_dividas', text: 'Deixei de pagar o que devia ou adiei uma restituição?', roots: ['greed'] },
      { id: 'c7_devolver', text: 'Deixei de devolver algo que achei ou que me emprestaram?', roots: ['greed'] },
      { id: 'c7_dividas_irresponsaveis', text: 'Fiz dívidas sem responsabilidade, sem ter como pagar?', roots: ['greed'] },
      { id: 'c7_apostas', text: 'Gastei com apostas e jogos de azar o que fazia falta, ou apostei de modo compulsivo?', roots: ['greed'] },
      { id: 'c7_impostos', text: 'Sonegei impostos ou fraudei governo, benefícios ou seguros?', roots: ['greed'] },
      { id: 'c7_suborno', text: 'Ofereci ou aceitei suborno, propina ou algum "jeitinho" desonesto?', roots: ['greed'] },
      { id: 'c7_pirataria', text: 'Usei pirataria de filmes, músicas, programas ou contas sem pagar a quem tem direito?', roots: ['greed'] },
      { id: 'c7_prejuizo', text: 'Prejudiquei alguém financeiramente?', roots: ['greed'] },
      { id: 'c7_salario', text: 'Fui injusto em salário, contrato ou pagamento?', roots: ['greed'] },
      { id: 'c7_compromissos', text: 'Deixei de cumprir contratos ou compromissos justos que assumi?' },
      { id: 'c7_trabalho', text: 'Fui desonesto no trabalho ou no estudo, usando mal o tempo, os recursos ou a confiança recebidos?', roots: ['sloth', 'greed'] },
      { id: 'c7_vantagem', text: 'Busquei vantagem indevida?', roots: ['greed'] },
      { id: 'c7_desperdicio', text: 'Desperdicei ou estraguei bens que me foram confiados?' },
      { id: 'c7_negar_ajuda', text: 'Neguei ajuda que podia dar sem sacrifício sério?', roots: ['greed'] },
    ],
    howToImprove: [
      'Restituir o que for possível.',
      'Cumprir deveres profissionais com retidão.',
      'Cuidar melhor dos bens confiados.',
    ],
  },
  {
    id: 'commandment_8',
    type: 'commandment',
    title: '8º Mandamento',
    summary: 'Verdade, fofoca, julgamentos e segredos',
    subtitle: 'Não levantar falso testemunho',
    explanation:
      'Examine se suas palavras serviram à verdade e à caridade, ou se feriram reputações e relações.',
    virtue: 'verdade, prudência e caridade',
    questions: [
      { id: 'c8_mentira', text: 'Menti ou fui falso nas palavras?' },
      { id: 'c8_fofoca', text: 'Fiz fofoca ou espalhei boatos e notícias sem verificar?' },
      { id: 'c8_detracao', text: 'Revelei defeitos reais de alguém sem necessidade?' },
      { id: 'c8_calunia', text: 'Inventei ou exagerei defeitos de alguém?', roots: ['envy'] },
      { id: 'c8_juizo', text: 'Julguei sem conhecer ou alimentei suspeitas injustas?', roots: ['pride'] },
      { id: 'c8_reparar_fama', text: 'Deixei de reparar a fama de alguém que prejudiquei com minhas palavras?', roots: ['pride'] },
      { id: 'c8_omissao', text: 'Calei a verdade quando devia falar?' },
      { id: 'c8_segredo', text: 'Revelei um segredo, inclusive profissional, que devia guardar?' },
      { id: 'c8_privacidade', text: 'Invadi a privacidade de alguém, lendo suas mensagens ou bisbilhotando sua vida?' },
      { id: 'c8_bajulacao', text: 'Bajulei alguém ou elogiei falsamente para conseguir vantagem?', roots: ['greed'] },
      { id: 'c8_hipocrisia', text: 'Fui hipócrita, fingindo ser o que não sou?', roots: ['pride'] },
      { id: 'c8_documentos', text: 'Fui desonesto em documentos, declarações ou avaliações?' },
    ],
    howToImprove: [
      'Corrigir uma mentira ou exagero.',
      'Falar do próximo apenas com necessidade e caridade.',
      'Guardar silêncio quando a fala não edifica.',
    ],
  },
  {
    id: 'commandment_9',
    type: 'commandment',
    title: '9º Mandamento',
    summary: 'Pureza de pensamentos, olhares e desejos',
    subtitle: 'Não desejar a pessoa do próximo',
    explanation:
      'Examine a pureza interior: pensamentos, olhares, lembranças, desejos e afetos.',
    virtue: 'pureza de coração e fidelidade',
    questions: [
      { id: 'c9_pensamentos', text: 'Consenti pensamentos, fantasias ou desejos impuros?', roots: ['lust'], grave: true },
      { id: 'c9_olhar', text: 'Procurei olhar com malícia o que não devia?', roots: ['lust'] },
      { id: 'c9_lembrancas', text: 'Alimentei de propósito lembranças ou imagens impuras?', roots: ['lust'] },
      { id: 'c9_comprometida', text: 'Desejei ou alimentei afeto por pessoa comprometida?', roots: ['lust'] },
      { id: 'c9_proximidade', text: 'Busquei proximidade ou conversas ambíguas que alimentam um envolvimento indevido?', roots: ['lust'] },
    ],
    howToImprove: [
      'Cortar conversas ambíguas.',
      'Evitar olhares e lembranças alimentadas.',
      'Rezar pela pureza de coração.',
    ],
  },
  {
    id: 'commandment_10',
    type: 'commandment',
    title: '10º Mandamento',
    summary: 'Inveja, apego e ingratidão',
    subtitle: 'Não cobiçar as coisas alheias',
    explanation: 'Examine inveja, comparação, apego e ingratidão.',
    virtue: 'desapego, gratidão e contentamento',
    questions: [
      { id: 'c10_inveja', text: 'Fiquei triste com o bem dos outros ou desejei que perdessem o que têm?', roots: ['envy'] },
      { id: 'c10_cobica', text: 'Desejei injustamente o que é dos outros, ou o lugar de alguém?', roots: ['envy', 'greed'] },
      { id: 'c10_comparacao', text: 'Comparei minha vida com a dos outros a ponto de gerar amargura?', roots: ['envy'] },
      { id: 'c10_apego', text: 'Fui apegado demais a bens materiais, ou tive medo desordenado de perdê-los?', roots: ['greed'] },
      { id: 'c10_ingratidao', text: 'Fui ingrato pelo que tenho ou reclamei da minha condição?', roots: ['envy', 'pride'] },
      { id: 'c10_ambicao', text: 'Busquei sucesso ou posição por vaidade e ambição desordenada?', roots: ['pride', 'greed'] },
    ],
    howToImprove: [
      'Agradecer três bens concretos.',
      'Alegrar-se pelo bem de outra pessoa.',
      'Praticar um gesto de generosidade.',
    ],
  },
];

export const churchPreceptExam: ExamSource[] = [
  {
    id: 'church_precepts',
    type: 'church_precept',
    title: 'Preceitos da Igreja',
    subtitle: 'O mínimo que a Igreja pede aos fiéis',
    explanation:
      'Os preceitos garantem o mínimo de oração, sacramentos e penitência. A Missa de domingo já foi examinada no 3º mandamento.',
    virtue: 'fidelidade e obediência filial à Igreja',
    questions: [
      { id: 'p_confissao_anual', text: 'Deixei passar mais de um ano sem me confessar?', roots: ['sloth'], grave: true },
      { id: 'p_comunhao_pascal', text: 'Deixei de comungar ao menos uma vez no tempo da Páscoa?', roots: ['sloth'], grave: true },
      { id: 'p_jejum', text: 'Deixei de jejuar na Quarta-feira de Cinzas ou na Sexta-feira Santa sem motivo justo (obrigação dos 18 aos 59 anos)?', roots: ['gluttony'], grave: true },
      { id: 'p_abstinencia', text: 'Deixei de fazer, nas sextas-feiras, a abstinência de carne ou outra penitência que a substitua?', roots: ['gluttony'] },
      { id: 'p_ajudar_igreja', text: 'Deixei de ajudar a Igreja nas suas necessidades (dízimo, ofertas ou serviço), podendo fazê-lo?', roots: ['greed'] },
    ],
    howToImprove: [
      'Marcar na agenda a próxima confissão.',
      'Escolher uma penitência fixa para as sextas-feiras.',
      'Contribuir com a paróquia de forma regular.',
    ],
  },
];

export const omissionExam: ExamSource[] = [
  {
    id: 'omissions',
    type: 'omission',
    title: 'Omissões',
    subtitle: 'O bem que eu podia ter feito',
    explanation:
      'Também se peca deixando de fazer. Pense nas oportunidades concretas de amar que passaram por você.',
    virtue: 'caridade ativa e coragem',
    questions: [
      { id: 'o_bem', text: 'Deixei de fazer, por comodismo, um bem claro que estava ao meu alcance?', roots: ['sloth'] },
      { id: 'o_correcao', text: 'Deixei de corrigir com caridade alguém que estava errando, quando me cabia fazê-lo?', roots: ['sloth'] },
      { id: 'o_defender', text: 'Deixei de defender alguém que era atacado ou injustiçado na minha presença?' },
      { id: 'o_obras', text: 'Deixei de visitar, consolar ou acompanhar alguém doente, sozinho ou sofrendo, podendo fazê-lo?', roots: ['sloth'] },
      { id: 'o_oracao_outros', text: 'Deixei de rezar por quem me pediu ou depende das minhas orações?', roots: ['sloth'] },
    ],
    howToImprove: [
      'Fazer hoje o bem que ficou pendente.',
      'Praticar uma obra de misericórdia nesta semana.',
      'Rezar pelas pessoas que pediram oração.',
    ],
  },
];

export const lastConfessionExam: ExamSource[] = [
  {
    id: 'last_confession',
    type: 'confession',
    title: 'Última confissão',
    subtitle: 'Como foi a última vez que me confessei',
    explanation:
      'Olhe para a última confissão com confiança: o que ficou pendente pode ser resolvido na próxima.',
    virtue: 'sinceridade e perseverança',
    questions: [
      {
        id: 'uc_omiti',
        text: 'Omiti de propósito um pecado grave na última confissão, por vergonha ou medo?',
        grave: true,
        hint: {
          text: 'Diga isso ao padre na próxima confissão: ele vai orientar como refazê-la. A misericórdia de Deus é maior que a vergonha.',
          show: 'checked',
        },
      },
      { id: 'uc_penitencia', text: 'Deixei de cumprir a penitência da última confissão?', roots: ['sloth'] },
      { id: 'uc_proposito', text: 'Voltei, sem lutar, às ocasiões de pecado que prometi evitar?', roots: ['sloth'] },
    ],
    howToImprove: [
      'Cumprir a penitência logo depois da confissão.',
      'Anotar o propósito feito na confissão.',
      'Confessar-se com regularidade.',
    ],
  },
];

export const capitalSinExam: ExamSource[] = [
  {
    id: 'capital_pride',
    type: 'capital_sin',
    rootId: 'pride',
    title: 'Soberba',
    subtitle: 'Virtude oposta: humildade',
    explanation: 'A soberba coloca o eu no centro e resiste à correção.',
    virtue: 'humildade',
    questions: [
      { id: 'cs_pride_correcao', text: 'Recusei uma correção ou me defendi sem ouvir?' },
      { id: 'cs_pride_parecer', text: 'Quis parecer melhor que os outros ou busquei elogios?' },
      { id: 'cs_pride_desprezo', text: 'Desprezei alguém interiormente, julgando-me superior?' },
      { id: 'cs_pride_razao', text: 'Quis sempre ter razão, sem abertura para ouvir?' },
      { id: 'cs_pride_perdao', text: 'Tive dificuldade de admitir um erro ou de pedir perdão?' },
      { id: 'cs_pride_merito', text: 'Atribuí a mim méritos que vêm de Deus ou da ajuda dos outros?' },
    ],
    howToImprove: [
      'Aceitar uma correção sem se defender.',
      'Pedir perdão com simplicidade.',
      'Servir sem buscar reconhecimento.',
    ],
  },
  {
    id: 'capital_greed',
    type: 'capital_sin',
    rootId: 'greed',
    title: 'Avareza',
    subtitle: 'Virtude oposta: generosidade',
    explanation: 'A avareza prende o coração aos bens e fecha a mão.',
    virtue: 'generosidade',
    questions: [
      { id: 'cs_greed_decisoes', text: 'Tomei decisões guiado principalmente pelo dinheiro ou pelo ganho?' },
      { id: 'cs_greed_ansiedade', text: 'Vivi ansioso ou obcecado com dinheiro e bens?' },
    ],
    howToImprove: [
      'Fazer uma pequena oferta ou ajuda concreta.',
      'Pagar ou devolver o que é devido.',
      'Agradecer antes de reclamar do que falta.',
    ],
  },
  {
    id: 'capital_lust',
    type: 'capital_sin',
    rootId: 'lust',
    title: 'Luxúria',
    subtitle: 'Virtude oposta: castidade',
    explanation: 'A luxúria desordena o desejo e usa pessoas como objeto.',
    virtue: 'castidade',
    questions: [
      { id: 'cs_lust_curiosidade', text: 'Brinquei com a tentação por curiosidade, em vez de cortá-la no começo?' },
      { id: 'cs_lust_lugar', text: 'Deixei o prazer sensual tomar o lugar da oração, do dever ou do amor verdadeiro?' },
    ],
    howToImprove: [
      'Fugir no começo da tentação.',
      'Eliminar conteúdo e contatos perigosos.',
      'Pedir ajuda se houver repetição.',
    ],
  },
  {
    id: 'capital_wrath',
    type: 'capital_sin',
    rootId: 'wrath',
    title: 'Ira',
    subtitle: 'Virtude oposta: mansidão/paciência',
    explanation: 'A ira feriu a paz quando a reação passou da medida.',
    virtue: 'mansidão e paciência',
    questions: [
      { id: 'cs_wrath_impulso', text: 'Reagi sem pensar, deixando a raiva conduzir?' },
      { id: 'cs_wrath_silencio', text: 'Usei o silêncio, a frieza ou a indiferença para castigar alguém?' },
      { id: 'cs_wrath_vulneraveis', text: 'Perdi a paciência com pessoas frágeis, como crianças, idosos ou doentes?' },
    ],
    howToImprove: [
      'Esperar antes de responder.',
      'Pedir perdão sem adiar.',
      'Rezar por quem irrita.',
    ],
  },
  {
    id: 'capital_gluttony',
    type: 'capital_sin',
    rootId: 'gluttony',
    title: 'Gula',
    subtitle: 'Virtude oposta: temperança',
    explanation:
      'A gula busca conforto sem medida em comida, bebida, telas ou entretenimento, enfraquecendo o domínio de si.',
    virtue: 'temperança',
    questions: [
      { id: 'cs_gluttony_excesso', text: 'Comi ou bebi sem moderação?' },
      { id: 'cs_gluttony_anestesia', text: 'Usei comida, bebida, telas ou entretenimento para anestesiar a alma?' },
      { id: 'cs_gluttony_conforto', text: 'Busquei conforto demais ou me deixei dominar pelas vontades?' },
      { id: 'cs_gluttony_exigencia', text: 'Fui exigente demais ou reclamei da comida?' },
    ],
    howToImprove: [
      'Praticar uma pequena renúncia.',
      'Comer e beber com gratidão.',
      'Não usar conforto para fugir do dever.',
    ],
  },
  {
    id: 'capital_envy',
    type: 'capital_sin',
    rootId: 'envy',
    title: 'Inveja',
    subtitle: 'Virtude oposta: caridade',
    explanation: 'A inveja entristece com o bem dos outros.',
    virtue: 'caridade e gratidão',
    questions: [
      { id: 'cs_envy_diminuir', text: 'Desvalorizei ou diminuí a conquista de alguém?' },
      { id: 'cs_envy_alegrar', text: 'Tive dificuldade de elogiar ou de me alegrar com o bem do outro?' },
    ],
    howToImprove: [
      'Elogiar sinceramente uma pessoa.',
      'Agradecer os próprios dons.',
      'Rezar por quem recebeu um bem.',
    ],
  },
  {
    id: 'capital_sloth',
    type: 'capital_sin',
    rootId: 'sloth',
    title: 'Preguiça',
    subtitle: 'Virtude oposta: diligência',
    explanation:
      'A preguiça, especialmente a acídia, adia o bem possível e torna pesado aquilo que aproxima de Deus.',
    virtue: 'diligência',
    questions: [
      { id: 'cs_sloth_adiar', text: 'Adiei o que devia fazer?' },
      { id: 'cs_sloth_tempo', text: 'Perdi tempo sem necessidade, inclusive no celular?' },
      { id: 'cs_sloth_conversao', text: 'Deixei de dar passos necessários à minha conversão por inércia ou medo do esforço?' },
    ],
    howToImprove: [
      'Fazer primeiro o dever mais claro.',
      'Definir um limite de celular.',
      'Cumprir uma pequena tarefa sem adiar.',
    ],
  },
];

/**
 * Estado de vida: hoje aparece só no Guia. Será revisto na Fase 3
 * (perfil de estado de vida), quando passará a filtrar o exame.
 */
export const stateOfLifeExam: ExamSource[] = [
  {
    id: 'state_prayer',
    type: 'state_of_life',
    title: 'Vida de oração',
    subtitle: 'Fidelidade ao encontro com Deus',
    explanation: 'Examine se houve tempo real para Deus.',
    virtue: 'recolhimento e perseverança',
    questions: [
      { id: 'sl_prayer_tempo', text: 'Reservei tempo para Deus?' },
      { id: 'sl_prayer_presenca', text: 'Rezei com presença?' },
      { id: 'sl_prayer_silencio', text: 'Fugi do silêncio?' },
      { id: 'sl_prayer_palavra', text: 'Procurei a Palavra de Deus?' },
      { id: 'sl_prayer_intercessao', text: 'Rezei pelos outros?' },
      { id: 'sl_prayer_proposito', text: 'Fui fiel ao propósito espiritual?' },
      { id: 'sl_prayer_pressa', text: 'Deixei a pressa dominar a oração?' },
    ],
    howToImprove: [
      'Escolher um horário fixo de oração.',
      'Começar com poucos minutos bem rezados.',
      'Desligar distrações durante a oração.',
    ],
  },
  {
    id: 'state_family',
    type: 'state_of_life',
    title: 'Família',
    subtitle: 'Caridade dentro de casa',
    explanation: 'Examine presença, paciência, serviço e perdão.',
    virtue: 'caridade doméstica',
    questions: [
      { id: 'sl_family_presente', text: 'Fui presente em casa?' },
      { id: 'sl_family_impaciente', text: 'Fui impaciente?' },
      { id: 'sl_family_grosseria', text: 'Respondi com grosseria?' },
      { id: 'sl_family_ajudei', text: 'Ajudei sem reclamar?' },
      { id: 'sl_family_pedi_perdao', text: 'Pedi perdão?' },
      { id: 'sl_family_perdoei', text: 'Perdoei?' },
      { id: 'sl_family_grato', text: 'Fui grato pela minha família?' },
    ],
    howToImprove: [
      'Fazer um serviço concreto.',
      'Evitar respostas duras.',
      'Pedir perdão no mesmo dia.',
    ],
  },
  {
    id: 'state_dating',
    type: 'state_of_life',
    title: 'Namoro/Noivado',
    subtitle: 'Verdade, pureza e responsabilidade',
    explanation: 'Examine limites, respeito e intenção reta.',
    virtue: 'castidade e respeito',
    questions: [
      { id: 'sl_dating_sincero', text: 'Fui sincero?' },
      { id: 'sl_dating_manipulei', text: 'Manipulei afetos?' },
      { id: 'sl_dating_limites', text: 'Fui imprudente nos limites?' },
      { id: 'sl_dating_ocasiao', text: 'Busquei ocasião perigosa?' },
      { id: 'sl_dating_respeito', text: 'Respeitei a pessoa amada?' },
      { id: 'sl_dating_possessivo', text: 'Fui possessivo?' },
      { id: 'sl_dating_rezei', text: 'Rezei pela relação?' },
    ],
    howToImprove: [
      'Combinar limites claros.',
      'Evitar lugares e horários perigosos.',
      'Cultivar diálogo honesto.',
    ],
  },
  {
    id: 'state_work',
    type: 'state_of_life',
    title: 'Trabalho',
    subtitle: 'Diligência, honestidade e serviço',
    explanation: 'Examine deveres profissionais ou estudos.',
    virtue: 'diligência e justiça',
    questions: [
      { id: 'sl_work_deveres', text: 'Cumpri meus deveres?' },
      { id: 'sl_work_preguica', text: 'Fui preguiçoso?' },
      { id: 'sl_work_tempo', text: 'Roubei tempo?' },
      { id: 'sl_work_honesto', text: 'Fui honesto?' },
      { id: 'sl_work_colegas', text: 'Fui justo com colegas?' },
      { id: 'sl_work_vantagem', text: 'Procurei vantagem indevida?' },
      { id: 'sl_work_oferta', text: 'Ofereci o trabalho a Deus?' },
    ],
    howToImprove: [
      'Resolver uma pendência concreta.',
      'Trabalhar com retidão mesmo sem ser visto.',
      'Evitar distrações no horário de dever.',
    ],
  },
  {
    id: 'state_phone',
    type: 'state_of_life',
    title: 'Uso do tempo e celular',
    subtitle: 'Temperança na atenção',
    explanation: 'Examine se o celular serviu ao bem ou dominou o dia.',
    virtue: 'temperança e vigilância',
    questions: [
      { id: 'sl_phone_mal', text: 'Usei mal o celular?' },
      { id: 'sl_phone_tempo', text: 'Perdi tempo sem necessidade?' },
      { id: 'sl_phone_dever', text: 'Fugi do dever pela tela?' },
      { id: 'sl_phone_conteudo', text: 'Busquei conteúdo perigoso?' },
      { id: 'sl_phone_oracao', text: 'Troquei oração por distração?' },
      { id: 'sl_phone_sono', text: 'Prejudiquei o sono?' },
      { id: 'sl_phone_redes', text: 'Fui inútil nas redes sociais?' },
    ],
    howToImprove: [
      'Definir um período sem celular.',
      'Remover conteúdo que leva à queda.',
      'Dormir sem levar o celular para a cama.',
    ],
  },
  {
    id: 'state_charity',
    type: 'state_of_life',
    title: 'Caridade',
    subtitle: 'Amor concreto ao próximo',
    explanation: 'Examine atenção, serviço e misericórdia.',
    virtue: 'amor fraterno',
    questions: [
      { id: 'sl_charity_percebi', text: 'Percebi quem precisava de mim?' },
      { id: 'sl_charity_ajudei', text: 'Ajudei alguém?' },
      { id: 'sl_charity_indiferente', text: 'Fui indiferente?' },
      { id: 'sl_charity_frio', text: 'Fui frio com quem sofre?' },
      { id: 'sl_charity_rezei', text: 'Rezei por quem me feriu?' },
      { id: 'sl_charity_elogio', text: 'Fiz o bem sem buscar elogio?' },
      { id: 'sl_charity_misericordia', text: 'Fui misericordioso?' },
    ],
    howToImprove: [
      'Praticar uma obra de misericórdia.',
      'Ajudar alguém discretamente.',
      'Rezar por uma pessoa difícil.',
    ],
  },
  {
    id: 'state_truth',
    type: 'state_of_life',
    title: 'Justiça e verdade',
    subtitle: 'Retidão nas palavras e compromissos',
    explanation: 'Examine honestidade, reparação e fidelidade à palavra.',
    virtue: 'retidão e veracidade',
    questions: [
      { id: 'sl_truth_justo', text: 'Fui justo?' },
      { id: 'sl_truth_verdadeiro', text: 'Fui verdadeiro?' },
      { id: 'sl_truth_promessas', text: 'Cumpri promessas?' },
      { id: 'sl_truth_reparar', text: 'Devo reparar algo?' },
      { id: 'sl_truth_dinheiro', text: 'Fui correto com dinheiro?' },
      { id: 'sl_truth_caridade', text: 'Falei com caridade?' },
      { id: 'sl_truth_segredo', text: 'Guardei segredo devido?' },
    ],
    howToImprove: [
      'Reparar uma injustiça possível.',
      'Cumprir uma promessa pendente.',
      'Falar a verdade com caridade.',
    ],
  },
];

export const fullExamContent: ExamSource[] = [
  ...commandmentExam,
  ...churchPreceptExam,
  ...omissionExam,
  ...lastConfessionExam,
  ...capitalSinExam,
];

const capitalSinTitles: Record<CapitalSinId, string> = Object.fromEntries(
  capitalSinExam
    .filter((source) => source.rootId)
    .map((source) => [source.rootId as CapitalSinId, source.title])
) as Record<CapitalSinId, string>;

export function capitalSinTitle(root: CapitalSinId): string {
  return capitalSinTitles[root];
}

/** Texto com que uma pergunta marcada é guardada nos registros. */
export function questionRecordText(question: string): string {
  return question.endsWith('?') ? question.slice(0, -1) + '.' : question;
}

/** Raízes de um registro salvo a partir de uma pergunta do exame. */
const rootsByRecord: Map<string, CapitalSinId[]> = new Map(
  fullExamContent.flatMap((source) =>
    source.questions.map((question): [string, CapitalSinId[]] => [
      `${source.id}|${questionRecordText(question.text)}`,
      source.rootId ? [source.rootId] : question.roots ?? [],
    ])
  )
);

export function rootsForRecord(sourceId: string, text: string): CapitalSinId[] {
  return rootsByRecord.get(`${sourceId}|${text}`) ?? [];
}

/** Chave estável de uma pergunta dentro do exame. */
export function questionKey(sourceId: string, questionId: string): string {
  return `${sourceId}:${questionId}`;
}

/**
 * Faltas ligadas a cada raiz (pecado capital), vindas de todos os blocos que
 * não são os próprios pecados capitais.
 */
export const questionsByRoot: Record<CapitalSinId, { key: string; text: string }[]> =
  fullExamContent.filter((source) => source.type !== 'capital_sin').reduce((acc, source) => {
    for (const question of source.questions) {
      for (const root of question.roots ?? []) {
        (acc[root] ??= []).push({
          key: questionKey(source.id, question.id),
          text: question.text,
        });
      }
    }
    return acc;
  }, {} as Record<CapitalSinId, { key: string; text: string }[]>);
