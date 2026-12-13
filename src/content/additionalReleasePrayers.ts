import { contritionPrayer, openingPrayer } from './examPrayers';
import { rosaryAngelus, rosaryOffering, rosaryThanksgiving, salveRainhaParagraphs } from './rosaryPrayers';
import { releasePrayers } from './releasePrayers';

type Citation = (typeof releasePrayers)[string];

const original = (paragraphs: readonly string[], approvedReplacement = false): Citation => ({
  edition: 'Brisa · redação própria de 13/12/2026',
  reference: 'Registro de procedência da Biblioteca do Brisa',
  status: 'autorizada',
  scope: approvedReplacement
    ? 'Redação própria. Substituição de texto de tela autorizada por Rafael em 13/12/2026.'
    : 'Composição deste trabalho para a Biblioteca do Brisa.',
  paragraphs,
});

const traditional = (edition: string, reference: string, paragraphs: readonly string[],
  status: Citation['status'] = 'autorizada', approvedReplacement = false): Citation => ({
  edition, reference, status, paragraphs,
  scope: status === 'dominio_publico' ? 'Fórmula histórica em latim, sem redação moderna.'
    : 'Tradução própria a partir da fórmula histórica.' + (approvedReplacement
      ? ' Substituição de texto de tela autorizada por Rafael em 13/12/2026.' : ''),
});

const appendix = 'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html';
const angelusSource = 'Ângelus · fórmula latina tradicional documentada no apêndice do Compêndio';
const aveMaria = releasePrayers.ave_maria.paragraphs.join(' ');
const gloriaFinal = releasePrayers.gloria_ao_pai.paragraphs.join(' ');
const angelusVerses = rosaryAngelus.map((pair) => pair.join('\n'));

export const additionalReleasePrayers: Readonly<Record<string, Citation>> = {
  oracao_inicial_exame_diario: original(openingPrayer.split('\n\n'), true),
  ato_contricao_exame_diario: original(contritionPrayer.split('\n\n'), true),
  oferecimento_terco: original(rosaryOffering, true),
  infinitas_gracas: original([rosaryThanksgiving], true),
  angelus_versiculos_terco: traditional(angelusSource, appendix, angelusVerses, 'autorizada', true),
  salve_rainha: traditional('Salve Regina · antífona latina e versículo tradicionais', appendix,
    salveRainhaParagraphs, 'autorizada', true),
  angelus: traditional(angelusSource, appendix, [
    ...angelusVerses.flatMap((verse) => [verse, aveMaria]),
    'Rogai por nós, Santa Mãe de Deus. Que nos tornemos dignos das promessas de Cristo.',
    'Oremos. Derramai, Senhor, a vossa graça em nossos corações. Pelo anúncio do anjo, conhecemos a encarnação de Cristo, vosso Filho. Conduzi-nos por sua paixão e cruz à glória da ressurreição. Pelo mesmo Cristo, nosso Senhor. Amém.',
    gloriaFinal,
  ]),
  oracao_preparatoria_exame: original(["Senhor Jesus, aquietai meu coração diante de Vós. Guardai-me da pressa e dai-me franqueza para examinar o que fiz, o bem que deixei de fazer e a quem devo pedir perdão. Que eu termine este exame mais atento ao próximo e mais pronto a seguir-Vos. Amém."]),
  conhecer_pecados: original(["Deus de verdade, iluminai as lembranças que eu prefiro evitar. Mostrai-me onde escolhi a indiferença, o orgulho ou a mentira. Dai-me coragem para chamar cada falta pelo nome e confiança para buscar o vosso perdão. Amém."]),
  agradecimento_exame: original(["Pai, dou-Vos graças pelas pessoas que encontrei, pelo trabalho que pude fazer e pelo bem que recebi sem perceber. Ajudai-me a recordar um gesto de bondade deste dia e a responder a ele com um gesto meu. Amém."]),
  ato_contricao_breve: original(["Jesus, arrependo-me do mal que escolhi e do bem que não fiz. Concedei-me o vosso perdão e sustentai a decisão de reparar o que estiver ao meu alcance. Amém."]),
  antes_confissao: original(["Senhor, vou confessar diante de Vós o que pesa em minha consciência. Ajudai-me a falar com clareza, a escutar com humildade e a receber a penitência com disposição sincera. Dai-me a paz de confiar na vossa misericórdia. Amém."]),
  vencer_vergonha: original(["Jesus, conheceis tudo o que tenho medo de dizer. Dai-me a simplicidade de confessar minhas faltas sem me desculpar nem me condenar. Fazei que eu abra o coração à vossa graça. Amém."]),
  bom_proposito: original(["Senhor, mostrai-me o primeiro passo da mudança que Vos prometo. Ajudai-me a evitar a ocasião que me enfraquece, a pedir ajuda quando for preciso e a recompor o bem que ficou ferido. Amém."]),
  depois_confissao: original(["Senhor Jesus, obrigado pelo perdão que recebi. Quero guardar a paz que me concedestes e levar a sério a penitência que aceitei. Quando eu esquecer este dia, lembrai-me de recomeçar com a mesma confiança. Amém."]),
  acao_gracas_confissao: original(["Pai misericordioso, bendigo-Vos porque me destes outra vez a alegria de voltar. Que a graça deste sacramento se reconheça na paciência, na reparação e na bondade que eu oferecer a quem convive comigo. Amém."]),
  nossa_senhora_confissao: original(["Maria, Mãe de Jesus, acompanhai-me quando eu for me confessar. Ajudai-me a desejar a verdade mais que a boa impressão, e a confiar que o vosso Filho recebe quem volta para Ele. Amém."]),
  espirito_santo_luz: original(["Espírito Santo, iluminai o instante em que tomei uma decisão apressada. Mostrai-me a quem feri e o bem que ainda posso fazer. Dai-me firmeza para começar e paciência para perseverar. Amém."]),
  adoracao_santissimo: original(["Jesus Cristo, eu Vos adoro na Eucaristia. Aqui vos entrego minhas preocupações e o que trago de bom neste dia. Dai-me tempo e silêncio para estar convosco, e ensinai-me a servir com a mesma generosidade com que Vos dais a nós. Amém."]),
  sao_jose: original(["São José, guardastes Jesus e Maria com paciência e fidelidade. Rogai por quem trabalha e por quem procura trabalho. Guardai nossas famílias nas decisões difíceis e ensinai-nos a cuidar das pessoas que Deus nos confia. Amém."]),
  latin_oratio_sancti_benedicti: original(["Sancte Benedicte, pro nobis ora. Adiuva nos ut Christum diligamus, humiliter fratribus serviamus et in oratione perseveremus. Amen."]),
  sao_francisco_instrumento_paz: original(["Senhor da paz, dai-me serenidade para escutar quem discorda de mim. Ajudai-me a abandonar uma palavra áspera, reparar uma ofensa e procurar quem ficou isolado. Onde a reconciliação depender de mim, fazei que eu dê o primeiro passo. Amém."]),
  santo_afonso_amor_jesus: original(["Jesus, por intercessão de Santo Afonso, ensinai-me a Vos amar de todo o coração. Mostrai-me como vosso amor pode orientar a próxima decisão deste dia. Quando eu me afastar, chamai-me de volta. Fazei-me fiel nas pequenas coisas, para que eu aprenda a entregar-Vos tudo. Amém."]),
  perseveranca: original(["Pai, sustentai o bem que comecei e me custa continuar. Quando eu tropeçar, dai-me coragem para levantar, pedir perdão e tentar de novo. Que a constância de cada dia me conduza à vossa presença. Amém."]),
  pedindo_pureza: original(["Jesus, guardai meus olhos e meu coração. Dai-me liberdade para abandonar o que me escraviza e respeito para olhar cada pessoa com dignidade. Que minhas escolhas expressem amor e fidelidade. Amém."]),
  sinal_da_cruz: original(["Senhor, que o sinal da cruz de Cristo nos recorde o vosso amor e nos ensine a viver em paz. Em nome do Pai, do Filho e do Espírito Santo. Amém."]),
  vinde_espirito_santo: traditional("Veni Sancte Spiritus · oração e coleta tradicionais", "https://www.gutenberg.org/files/62988/old/62988-h/62988-h.htm", ["Vinde, Espírito Santo. Enchei os corações dos vossos fiéis e acendei neles o fogo do vosso amor. Enviai o vosso Espírito e eles serão criados, e fareis nova a face da terra.","Ó Deus, que ensinastes os fiéis pela luz do Espírito Santo, concedei-nos discernir o que é reto pelo mesmo Espírito e alegrar-nos sempre em sua consolação. Por Cristo, nosso Senhor. Amém."]),
  comunhao_espiritual_santo_afonso: traditional("Santo Afonso de Ligório · fórmula de comunhão espiritual em Blessed Be God (1925), p. 321", "https://en.wikisource.org/wiki/Page:Blessedbegodcomp00call.pdf/371", ["Jesus, creio que estais presente no Santíssimo Sacramento. Amo-Vos acima de tudo e desejo acolher-Vos em mim. Como agora não Vos posso receber sacramentalmente, vinde espiritualmente ao meu coração. Abraço-Vos pela fé e uno-me a Vós. Não permitais que eu me afaste de Vós. Jesus, meu amor, acendei em meu coração um amor que permaneça sempre voltado para Vós. Amém."]),
  sao_miguel: traditional("Leão XIII · oração breve em latim, reproduzida pela Sala de Imprensa da Santa Sé em 29/09/2018", "https://press.vatican.va/content/salastampa/en/bollettino/pubblico/2018/09/29/180929d.pdf#page=2", ["São Miguel Arcanjo, defendei-nos na batalha. Sede nossa proteção contra a malícia e as ciladas do demônio. Que Deus lhe dê ordem, nós o pedimos humildemente. E vós, príncipe da milícia do céu, lançai pela força de Deus ao inferno Satanás e os espíritos maus que vagueiam pelo mundo para perder as almas. Amém."]),
  latin_sancte_michael: traditional("Leão XIII · oração breve em latim, reproduzida pela Sala de Imprensa da Santa Sé em 29/09/2018", "https://press.vatican.va/content/salastampa/en/bollettino/pubblico/2018/09/29/180929d.pdf#page=2", ["Sancte Michael Archangele, defende nos in proelio. Contra nequitiam et insidias diaboli esto praesidium. Imperet illi Deus, supplices deprecamur. Tuque, Princeps militiae caelestis, Satanam aliosque spiritus malignos, qui ad perditionem animarum pervagantur in mundo, divina virtute in infernum detrude. Amen."], "dominio_publico"),
  santo_inacio_tomai_senhor: traditional("Santo Inácio de Loyola · Exercícios espirituais, Contemplação para alcançar amor, testemunho de Elder Mullan (1914)", "https://www.ccel.org/i/ignatius/exercises/cache/exercises.html3#xvi-p12", ["Recebei, Senhor, minha liberdade inteira, minha memória, meu entendimento e minha vontade. Recebei aquilo que tenho e possuo. Vós mo destes e eu o devolvo a Vós. É todo vosso. Disponde de tudo segundo a vossa vontade. Dai-me vosso amor e vossa graça, que me bastam. Amém."]),
  santo_agostinho_conhecer: traditional("Santo Agostinho · Solilóquios, II, 1, oração inicial", "https://www.augustinus.it/latino/soliloqui/soliloqui_2_testo.htm", ["Deus, sempre o mesmo, que eu me conheça e Vos conheça. Eis o que peço em oração."]),
  sao_tomas_estudo: traditional("Creator ineffabilis · Raccolta (1910), oração antes do estudo", "https://homemcatolico.com/wp-content/uploads/2024/02/The-Raccolta-1910.pdf#page=33", ["Criador inefável, tirastes dos tesouros da sabedoria as hierarquias dos anjos e dispusestes com beleza todas as partes do universo. Vós, que sois a fonte da luz e da sabedoria e o princípio de tudo, lançai um raio da vossa claridade sobre as trevas da minha inteligência. Desfazei a dupla escuridão em que nasci, a do pecado e a da ignorância.","Vós, que tornais eloquente a língua das crianças, instruí a minha língua e derramai em meus lábios a graça da vossa bênção. Dai-me agudeza para entender, facilidade para lembrar, método e aptidão para aprender, precisão para interpretar e graça para me exprimir. Guiai o começo, conduzi o progresso e completai o fim. Vós que sois verdadeiro Deus e verdadeiro homem e viveis e reinais pelos séculos dos séculos. Amém."]),
};
