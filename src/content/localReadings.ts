// Leitura integral, no próprio aparelho, dos textos que já estavam no projeto (prayers.ts).
// Estar aqui não comprova fonte nem permissão: cada um continua como pendência de lançamento.
// Ficam de fora as formas em uso no Missal brasileiro.
export const localReadings: Readonly<Record<string, readonly string[]>> = {
  sinal_da_cruz: [
    'Pelo sinal da Santa Cruz, livrai-nos, Deus, Nosso Senhor, dos nossos inimigos. Em nome do Pai, do Filho e do Espírito Santo. Amém.',
  ],
  ave_maria: [
    'Ave Maria, cheia de graça, o Senhor é convosco. Bendita sois vós entre as mulheres e bendito é o fruto do vosso ventre, Jesus. Santa Maria, Mãe de Deus, rogai por nós, pecadores, agora e na hora de nossa morte. Amém.',
  ],
  gloria_ao_pai: [
    'Glória ao Pai, ao Filho e ao Espírito Santo. Como era no princípio, agora e sempre. Amém.',
  ],
  ato_contricao_tradicional: [
    'Meu Deus, eu me arrependo de todo o coração de Vos ter ofendido, porque sois tão bom e amável. Prometo, com o auxílio da vossa graça, confessar-me, fazer penitência e nunca mais Vos tornar a ofender. Amém.',
  ],
  ato_contricao_breve: [
    'Meu Deus, tende piedade de mim, pecador. Dai-me dor sincera dos meus pecados e firme propósito de emenda. Amém.',
  ],
  vinde_espirito_santo: [
    'Vinde, Espírito Santo, enchei os corações dos vossos fiéis e acendei neles o fogo do vosso amor. Enviai o vosso Espírito e tudo será criado, e renovareis a face da terra.',
    'Oremos: Ó Deus, que instruístes os corações dos vossos fiéis com a luz do Espírito Santo, fazei que apreciemos retamente todas as coisas segundo o mesmo Espírito e gozemos sempre da sua consolação. Por Cristo, Senhor nosso. Amém.',
  ],
  espirito_santo_luz: [
    'Espírito Santo, luz das almas, iluminai minha consciência. Mostrai-me onde preciso mudar, dai-me humildade para reconhecer minhas faltas e coragem para voltar ao caminho de Deus. Amém.',
  ],
  oracao_preparatoria_exame: [
    'Meu Senhor e meu Deus, dai-me luz para reconhecer meus pecados, humildade para não me justificar, dor sincera por Vos ter ofendido e força para mudar de vida. Amém.',
  ],
  conhecer_pecados: [
    'Senhor, não permitais que eu me engane a mim mesmo. Mostrai-me minhas faltas com verdade e sustentai-me com a vossa misericórdia. Amém.',
  ],
  agradecimento_exame: [
    'Senhor, antes de olhar minhas faltas, quero reconhecer vossas graças. Obrigado pela vida, pelas pessoas confiadas a mim e pelas oportunidades de amar. Amém.',
  ],
  antes_confissao: [
    'Senhor Jesus Cristo, iluminai minha memória para que eu me recorde dos meus pecados. Dai clareza ao meu entendimento, arrependimento ao meu coração e confiança na vossa misericórdia. Amém.',
  ],
  vencer_vergonha: [
    'Senhor, dai-me simplicidade para dizer a verdade, sem esconder o que me envergonha e sem aumentar ou diminuir meus pecados. Que eu confesse com humildade e confiança. Amém.',
  ],
  bom_proposito: [
    'Jesus misericordioso, dai-me um propósito concreto, humilde e possível. Que eu não confie em minhas forças, mas na vossa graça. Amém.',
  ],
  depois_confissao: [
    'Senhor Jesus Cristo, eu Vos agradeço pela absolvição sacramental e pela vossa misericórdia. Guardai-me na paz, ajudai-me a cumprir a penitência e sustentai meu propósito. Amém.',
  ],
  acao_gracas_confissao: [
    'Pai de misericórdia, obrigado por me receber de volta. Que a paz deste sacramento dê frutos de caridade, reparação e vigilância. Amém.',
  ],
  a_vossa_protecao: [
    'À vossa proteção recorremos, Santa Mãe de Deus. Não desprezeis as nossas súplicas em nossas necessidades, mas livrai-nos sempre de todos os perigos, ó Virgem gloriosa e bendita. Amém.',
  ],
  nossa_senhora_confissao: [
    'Nossa Senhora, Mãe de misericórdia, acompanhai-me até o confessionário. Dai-me confiança, sinceridade e um coração arrependido. Amém.',
  ],
  anjo_guarda: [
    'Santo Anjo do Senhor, meu zeloso guardador, se a ti me confiou a piedade divina, sempre me rege, guarda, governa e ilumina. Amém.',
  ],
  sao_miguel: [
    'São Miguel Arcanjo, defendei-nos no combate. Sede o nosso refúgio contra as maldades e ciladas do demônio. Ordene-lhe Deus, instantemente o pedimos; e vós, príncipe da milícia celeste, pelo divino poder, precipitai no inferno a Satanás e a todos os espíritos malignos que andam pelo mundo para perder as almas. Amém.',
  ],
  alma_de_cristo: [
    'Alma de Cristo, santificai-me. Corpo de Cristo, salvai-me. Sangue de Cristo, inebriai-me. Água do lado de Cristo, lavai-me. Paixão de Cristo, confortai-me. Ó bom Jesus, ouvi-me. Dentro de vossas chagas, escondei-me. Não permitais que eu me separe de Vós. Do inimigo maligno, defendei-me. Na hora da minha morte, chamai-me e mandai-me ir para Vós, para que com os vossos santos Vos louve por todos os séculos. Amém.',
  ],
  pedindo_pureza: [
    'Jesus castíssimo, guardai meu olhar, minha imaginação, meus afetos e meu corpo. Dai-me um coração puro e decidido a fugir da ocasião de pecado. Amém.',
  ],
  perseveranca: [
    'Senhor, sei que sou fraco e que sem Vós nada posso fazer de bom. Concedei-me perseverança, prontidão para levantar após a queda e força para evitar as ocasiões de pecado. Amém.',
  ],
  latin_pater_noster: [
    'Pater noster, qui es in caelis: sanctificetur Nomen Tuum; adveniat Regnum Tuum; fiat voluntas Tua, sicut in caelo et in terra. Panem nostrum quotidianum da nobis hodie; et dimitte nobis debita nostra, sicut et nos dimittimus debitoribus nostris; et ne nos inducas in tentationem; sed libera nos a Malo. Amen.',
  ],
  latin_ave_maria: [
    'Ave, Maria, gratia plena, Dominus tecum. Benedicta tu in mulieribus, et benedictus fructus ventris tui, Iesus. Sancta Maria, Mater Dei, ora pro nobis peccatoribus, nunc et in hora mortis nostrae. Amen.',
  ],
  latin_gloria_patri: [
    'Gloria Patri, et Filio, et Spiritui Sancto. Sicut erat in principio, et nunc, et semper, et in saecula saeculorum. Amen.',
  ],
  latin_symbolum_apostolorum: [
    'Credo in Deum, Patrem omnipotentem, Creatorem caeli et terrae; et in Iesum Christum, Filium eius unicum, Dominum nostrum, qui conceptus est de Spiritu Sancto, natus ex Maria Virgine, passus sub Pontio Pilato, crucifixus, mortuus, et sepultus; descendit ad inferos; tertia die resurrexit a mortuis; ascendit ad caelos; sedet ad dexteram Dei Patris omnipotentis; inde venturus est iudicare vivos et mortuos. Credo in Spiritum Sanctum, sanctam Ecclesiam catholicam, sanctorum communionem, remissionem peccatorum, carnis resurrectionem, vitam aeternam. Amen.',
  ],
  latin_symbolum_nicaenum: [
    'Credo in unum Deum, Patrem omnipotentem, factorem caeli et terrae, visibilium omnium et invisibilium. Et in unum Dominum Iesum Christum, Filium Dei unigenitum, et ex Patre natum ante omnia saecula. Deum de Deo, Lumen de Lumine, Deum verum de Deo vero, genitum, non factum, consubstantialem Patri; per quem omnia facta sunt. Qui propter nos homines et propter nostram salutem descendit de caelis. Et incarnatus est de Spiritu Sancto ex Maria Virgine, et homo factus est. Crucifixus etiam pro nobis sub Pontio Pilato; passus et sepultus est, et resurrexit tertia die secundum Scripturas, et ascendit in caelum, sedet ad dexteram Patris. Et iterum venturus est cum gloria, iudicare vivos et mortuos, cuius regni non erit finis. Et in Spiritum Sanctum, Dominum et vivificantem, qui ex Patre Filioque procedit. Qui cum Patre et Filio simul adoratur et conglorificatur; qui locutus est per prophetas. Et unam, sanctam, catholicam et apostolicam Ecclesiam. Confiteor unum baptisma in remissionem peccatorum. Et expecto resurrectionem mortuorum, et vitam venturi saeculi. Amen.',
  ],
  latin_salve_regina: [
    'Salve, Regina, Mater misericordiae, vita, dulcedo et spes nostra, salve. Ad te clamamus, exsules filii Evae. Ad te suspiramus, gementes et flentes in hac lacrimarum valle. Eia ergo, advocata nostra, illos tuos misericordes oculos ad nos converte. Et Iesum, benedictum fructum ventris tui, nobis post hoc exsilium ostende. O clemens, o pia, o dulcis Virgo Maria.',
  ],
  latin_sub_tuum: [
    'Sub tuum praesidium confugimus, Sancta Dei Genitrix; nostras deprecationes ne despicias in necessitatibus, sed a periculis cunctis libera nos semper, Virgo gloriosa et benedicta.',
  ],
  latin_anima_christi: [
    'Anima Christi, sanctifica me. Corpus Christi, salva me. Sanguis Christi, inebria me. Aqua lateris Christi, lava me. Passio Christi, conforta me. O bone Iesu, exaudi me. Intra tua vulnera absconde me. Ne permittas me separari a te. Ab hoste maligno defende me. In hora mortis meae voca me, et iube me venire ad te, ut cum Sanctis tuis laudem te in saecula saeculorum. Amen.',
  ],
  latin_veni_creator: [
    'Veni, Creator Spiritus, mentes tuorum visita, imple superna gratia quae tu creasti pectora. Qui diceris Paraclitus, altissimi donum Dei, fons vivus, ignis, caritas, et spiritalis unctio.',
  ],
  latin_tantum_ergo: [
    'Tantum ergo Sacramentum veneremur cernui; et antiquum documentum novo cedat ritui; praestet fides supplementum sensuum defectui. Genitori Genitoque laus et iubilatio, salus, honor, virtus quoque sit et benedictio; procedenti ab utroque compar sit laudatio. Amen.',
  ],
  latin_sancte_michael: [
    'Sancte Michael Archangele, defende nos in proelio; contra nequitiam et insidias diaboli esto praesidium. Imperet illi Deus, supplices deprecamur; tuque, Princeps militiae caelestis, Satanam aliosque spiritus malignos, qui ad perditionem animarum pervagantur in mundo, divina virtute in infernum detrude. Amen.',
  ],
  latin_crux_sancti_benedicti: [
    'Crux sacra sit mihi lux; non draco sit mihi dux. Vade retro, Satana; numquam suade mihi vana. Sunt mala quae libas; ipse venena bibas.',
  ],
  latin_oratio_sancti_benedicti: [
    'O sancte Pater Benedicte, intercede pro nobis apud Deum, ut eius gratia muniti, tentationes vincamus, pacem diligamus et in via Christi perseveremus. Amen.',
  ],
  sao_francisco_instrumento_paz: [
    'Senhor, fazei-me instrumento de vossa paz. Onde houver ódio, que eu leve o amor; onde houver ofensa, o perdão; onde houver discórdia, a união; onde houver dúvida, a fé; onde houver erro, a verdade; onde houver desespero, a esperança; onde houver tristeza, a alegria; onde houver trevas, a luz. Fazei que eu procure mais consolar que ser consolado, compreender que ser compreendido, amar que ser amado. Amém.',
  ],
  santo_inacio_tomai_senhor: [
    'Tomai, Senhor, e recebei toda a minha liberdade, a minha memória, o meu entendimento e toda a minha vontade. Tudo o que tenho e possuo Vos me destes; a Vos, Senhor, o restituo. Tudo é vosso; disponde de tudo segundo a vossa vontade. Dai-me somente o vosso amor e a vossa graça, que isto me basta. Amém.',
  ],
  santo_agostinho_conhecer: [
    'Senhor Jesus, que eu Vos conheça e me conheça. Que nada deseje senão a Vos. Que eu me esqueça de mim e Vos ame. Que eu faça tudo por Vos. Que eu me humilhe e Vos exalte. Que eu pense sempre em Vos. Amém.',
  ],
  sao_tomas_estudo: [
    'Criador inefável, fonte da luz e da sabedoria, derramai sobre as trevas da minha inteligência um raio da vossa claridade. Dai-me agudeza para entender, capacidade para reter, método para aprender, sutileza para interpretar e graça abundante para falar. Amém.',
  ],
  santo_afonso_amor_jesus: [
    'Meu Jesus, eu Vos amo de todo o coração. Arrependo-me de Vos ter ofendido. Não permitais que eu torne a separar-me de Vos. Fazei que eu Vos ame sempre, e depois disponde de mim como quiserdes. Amém.',
  ],
  sao_bento_protecao: [
    'A Cruz Sagrada seja a minha luz. Não seja o dragão o meu guia. Retira-te, satanás; nunca me aconselhes coisas vãs. É mau o que me ofereces; bebe tu mesmo os teus venenos. Amém.',
  ],
  memorare: [
    'Lembrai-vos, ó piíssima Virgem Maria, que nunca se ouviu dizer que algum daqueles que recorreram à vossa proteção, imploraram a vossa assistência e reclamaram o vosso socorro fosse por Vos desamparado. Animado com igual confiança, a Vos recorro, ó Virgem das virgens, minha Mãe. Não desprezeis as minhas súplicas, mas ouvi-me propícia e alcançai-me o que Vos peço. Amém.',
  ],
  angelus: [
    'O Anjo do Senhor anunciou a Maria, e ela concebeu do Espírito Santo. Ave-Maria.',
    'Eis aqui a serva do Senhor; faça-se em mim segundo a vossa palavra. Ave-Maria.',
    'E o Verbo se fez carne, e habitou entre nós. Ave-Maria.',
    'Rogai por nós, Santa Mãe de Deus, para que sejamos dignos das promessas de Cristo.',
    'Oremos: infundi, Senhor, a vossa graça em nossas almas, para que, conhecendo pela anunciação do anjo a encarnação de Cristo, cheguemos por sua paixão e cruz à glória da ressurreição. Amém.',
  ],
  regina_caeli: [
    'Rainha do Céu, alegrai-vos, aleluia. Porque Aquele que merecestes trazer em vosso seio, aleluia, ressuscitou como disse, aleluia.',
    'Rogai por nós a Deus, aleluia.',
    'Exultai e alegrai-vos, ó Virgem Maria, aleluia, porque o Senhor ressuscitou verdadeiramente, aleluia.',
  ],
  sao_jose: [
    'A vós, São José, recorremos em nossa tribulação. Depois de implorar o auxílio de vossa santíssima Esposa, cheios de confiança solicitamos também o vosso patrocínio. Protegei a Igreja, guardai nossas famílias e conduzi-nos no caminho de Jesus. Amém.',
  ],
  ato_fe: [
    'Meu Deus, creio firmemente em tudo o que revelastes e a santa Igreja nos propõe para crer, porque sois a própria verdade. Nesta fé quero viver e morrer. Amém.',
  ],
  ato_esperanca: [
    'Meu Deus, espero com firme confiança que, pelos merecimentos de Jesus Cristo, me dareis a salvação eterna e as graças necessárias para alcança-la, porque sois infinitamente bom e fiel às vossas promessas. Amém.',
  ],
  ato_caridade: [
    'Meu Deus, amo-Vos sobre todas as coisas, de todo o meu coração, porque sois infinitamente bom e digno de todo amor. Por amor de Vos, amo também o meu próximo como a mim mesmo. Amém.',
  ],
  comunhao_espiritual_santo_afonso: [
    'Meu Jesus, eu creio que estais presente no Santíssimo Sacramento. Amo-Vos sobre todas as coisas e desejo receber-Vos em minha alma. Já que agora não posso receber-Vos sacramentalmente, vinde ao menos espiritualmente ao meu coração. Abraço-me convosco como se já Vos tivesse recebido e uno-me todo a Vos. Não permitais que eu me separe de Vos. Amém.',
  ],
  adoracao_santissimo: [
    'Meu Senhor Jesus Cristo, presente no Santíssimo Sacramento, eu Vos adoro com todo o meu coração. Aumentai minha fé, inflamai meu amor e ensinai-me a permanecer convosco em silêncio, reverência e gratidão. Amém.',
  ],
};
