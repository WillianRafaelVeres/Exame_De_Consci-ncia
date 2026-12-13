// Edição e procedência por versão, usadas internamente.
export type ReleasePrayer = { edition: string; reference: string; status: "dominio_publico" | "autorizada"; scope: string; paragraphs: readonly string[] };

export const releasePrayers: Readonly<Record<string, ReleasePrayer>> = {
  "pai_nosso": {
    "edition": "Vulgata Clementina, Mt 6,9–13 · edição latina de referência",
    "reference": "https://scriptura.fsspx.org/pt/versiculo/mat/6/9",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Pai nosso, que estais nos céus, santificado seja o vosso nome. Venha a nós o vosso reino. Cumpra-se a vossa vontade na terra assim como no céu.",
      "Dai-nos hoje o pão de cada dia. Perdoai as nossas dívidas como nós perdoamos aos nossos devedores. Não nos deixeis sucumbir à tentação e livrai-nos do mal. Amém."
    ]
  },
  "latin_pater_noster": {
    "edition": "Vulgata Clementina, Mt 6,9–13 · edição latina de referência",
    "reference": "https://scriptura.fsspx.org/pt/versiculo/mat/6/9",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Pater noster, qui es in caelis: sanctificetur Nomen Tuum; adveniat Regnum Tuum; fiat voluntas Tua, sicut in caelo et in terra. Panem nostrum quotidianum da nobis hodie; et dimitte nobis debita nostra, sicut et nos dimittimus debitoribus nostris; et ne nos inducas in tentationem; sed libera nos a Malo. Amen."
    ]
  },
  "ave_maria": {
    "edition": "Ave Maria · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Ave, Maria, cheia de graça, o Senhor é convosco. Bendita sois entre as mulheres, e bendito é Jesus, fruto do vosso ventre. Santa Maria, Mãe de Deus, rogai por nós pecadores, agora e na hora da nossa morte. Amém."
    ]
  },
  "latin_ave_maria": {
    "edition": "Ave Maria · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Ave, Maria, gratia plena, Dominus tecum. Benedicta tu in mulieribus, et benedictus fructus ventris tui, Iesus. Sancta Maria, Mater Dei, ora pro nobis peccatoribus, nunc et in hora mortis nostrae. Amen."
    ]
  },
  "gloria_ao_pai": {
    "edition": "Gloria Patri · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Glória ao Pai e ao Filho e ao Espírito Santo. Como era no princípio, agora e sempre, e pelos séculos dos séculos. Amém."
    ]
  },
  "latin_gloria_patri": {
    "edition": "Gloria Patri · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Gloria Patri, et Filio, et Spiritui Sancto. Sicut erat in principio, et nunc, et semper, et in saecula saeculorum. Amen."
    ]
  },
  "credo_apostolico": {
    "edition": "Símbolo dos Apóstolos · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Creio em Deus Pai todo-poderoso, Criador do céu e da terra. Creio em Jesus Cristo, seu Filho único, nosso Senhor. Concebido pelo Espírito Santo, nasceu de Maria Virgem. Sofreu sob Pôncio Pilatos, foi crucificado, morreu e foi sepultado. Desceu à morada dos mortos. Ressuscitou ao terceiro dia e subiu aos céus. Está sentado à direita de Deus Pai todo-poderoso e de lá virá julgar os vivos e os mortos.",
      "Creio no Espírito Santo, na santa Igreja católica, na comunhão dos santos, no perdão dos pecados, na ressurreição da carne e na vida eterna. Amém."
    ]
  },
  "latin_symbolum_apostolorum": {
    "edition": "Símbolo dos Apóstolos · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Credo in Deum, Patrem omnipotentem, Creatorem caeli et terrae; et in Iesum Christum, Filium eius unicum, Dominum nostrum, qui conceptus est de Spiritu Sancto, natus ex Maria Virgine, passus sub Pontio Pilato, crucifixus, mortuus, et sepultus; descendit ad inferos; tertia die resurrexit a mortuis; ascendit ad caelos; sedet ad dexteram Dei Patris omnipotentis; inde venturus est iudicare vivos et mortuos. Credo in Spiritum Sanctum, sanctam Ecclesiam catholicam, sanctorum communionem, remissionem peccatorum, carnis resurrectionem, vitam aeternam. Amen."
    ]
  },
  "latin_symbolum_nicaenum": {
    "edition": "Símbolo Niceno-Constantinopolitano · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Credo in unum Deum, Patrem omnipotentem, factorem caeli et terrae, visibilium omnium et invisibilium. Et in unum Dominum Iesum Christum, Filium Dei unigenitum, et ex Patre natum ante omnia saecula. Deum de Deo, Lumen de Lumine, Deum verum de Deo vero, genitum, non factum, consubstantialem Patri; per quem omnia facta sunt. Qui propter nos homines et propter nostram salutem descendit de caelis. Et incarnatus est de Spiritu Sancto ex Maria Virgine, et homo factus est. Crucifixus etiam pro nobis sub Pontio Pilato; passus et sepultus est, et resurrexit tertia die secundum Scripturas, et ascendit in caelum, sedet ad dexteram Patris. Et iterum venturus est cum gloria, iudicare vivos et mortuos, cuius regni non erit finis. Et in Spiritum Sanctum, Dominum et vivificantem, qui ex Patre Filioque procedit. Qui cum Patre et Filio simul adoratur et conglorificatur; qui locutus est per prophetas. Et unam, sanctam, catholicam et apostolicam Ecclesiam. Confiteor unum baptisma in remissionem peccatorum. Et expecto resurrectionem mortuorum, et vitam venturi saeculi. Amen."
    ]
  },
  "confesso": {
    "edition": "Confiteor tradicional, p. 331 · William Gahan, The Complete Manual of Catholic Piety",
    "reference": "https://www.gutenberg.org/files/62988/old/62988-h/62988-h.htm",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Confesso a Deus todo-poderoso, à bem-aventurada Maria sempre Virgem, a São Miguel Arcanjo, a São João Batista, aos santos apóstolos Pedro e Paulo, a todos os santos e a vós, irmãos, que muito pequei por pensamento, palavra e obra. Por minha culpa, por minha culpa, por minha máxima culpa.",
      "Por isso suplico à bem-aventurada Maria sempre Virgem, a São Miguel Arcanjo, a São João Batista, aos santos apóstolos Pedro e Paulo, a todos os santos e a vós, irmãos, que rogueis por mim ao Senhor nosso Deus. Amém."
    ]
  },
  "ato_contricao_tradicional": {
    "edition": "Ato de contrição · Thomas L. Kinkead, An Explanation of the Baltimore Catechism (1891)",
    "reference": "https://www.gutenberg.org/cache/epub/14554/pg14554-images.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Meu Deus, lamento de coração todos os meus pecados e os detesto. Por eles mereci perder o céu e sofrer as penas do inferno, mas sobretudo porque Vos ofendi, meu Deus, que sois todo bondade e digno de todo o meu amor.",
      "Resolvo, com o auxílio da vossa graça, confessar os meus pecados, cumprir a penitência e corrigir a minha vida. Amém."
    ]
  },
  "latin_salve_regina": {
    "edition": "Salve Regina · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Salve, Regina, Mater misericordiae, vita, dulcedo et spes nostra, salve. Ad te clamamus, exsules filii Evae. Ad te suspiramus, gementes et flentes in hac lacrimarum valle. Eia ergo, advocata nostra, illos tuos misericordes oculos ad nos converte. Et Iesum, benedictum fructum ventris tui, nobis post hoc exsilium ostende. O clemens, o pia, o dulcis Virgo Maria."
    ]
  },
  "regina_caeli": {
    "edition": "Regina Caeli · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Rainha do céu, alegrai-vos, aleluia. Aquele que merecestes carregar, aleluia, ressuscitou como disse, aleluia. Pedi a Deus por nós, aleluia.",
      "Exultai e alegrai-vos, Virgem Maria, aleluia. O Senhor ressuscitou verdadeiramente, aleluia.",
      "Ó Deus, que alegrastes o mundo pela ressurreição de vosso Filho Jesus Cristo, nosso Senhor, concedei-nos alcançar as alegrias eternas pela intercessão da Virgem Maria, sua Mãe. Pelo mesmo Cristo, nosso Senhor. Amém."
    ]
  },
  "a_vossa_protecao": {
    "edition": "Sub tuum praesidium · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Buscamos refúgio sob a vossa misericórdia, Santa Mãe de Deus. Acolhei nossas preces na necessidade. Livrai-nos dos perigos, Virgem gloriosa e bendita. Amém."
    ]
  },
  "latin_sub_tuum": {
    "edition": "Sub tuum praesidium · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Sub tuum praesidium confugimus, Sancta Dei Genitrix; nostras deprecationes ne despicias in necessitatibus, sed a periculis cunctis libera nos semper, Virgo gloriosa et benedicta."
    ]
  },
  "memorare": {
    "edition": "Memorare · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Recordai, ó bondosa Virgem Maria, que nunca se soube de alguém que, tendo buscado o vosso amparo, pedido o vosso auxílio e invocado a vossa intercessão, ficasse abandonado. Com essa confiança venho a vós, Virgem das virgens, minha Mãe. Venho como pecador arrependido. Mãe do Verbo, acolhei a minha súplica e ouvi-me com bondade. Amém."
    ]
  },
  "latin_veni_creator": {
    "edition": "Veni Creator Spiritus, hino 68 · The Hymns of the Breviary and Missal (1922)",
    "reference": "https://media.churchmusicassociation.org/pdf/hymnsofbreviary.pdf#page=162",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Veni, Creator Spiritus, mentes tuorum visita, imple superna gratia quae tu creasti pectora.",
      "Qui diceris Paraclitus, Altissimi donum Dei, fons vivus, ignis, caritas, et spiritalis unctio.",
      "Tu septiformis munere, digitus paternae dexterae, tu rite promissum Patris, sermone ditans guttura.",
      "Accende lumen sensibus, infunde amorem cordibus, infirma nostri corporis virtute firmans perpeti.",
      "Hostem repellas longius pacemque dones protinus. Ductore sic te praevio vitemus omne noxium.",
      "Per te sciamus da Patrem noscamus atque Filium, teque utriusque Spiritum credamus omni tempore.",
      "Deo Patri sit gloria, et Filio qui a mortuis surrexit, ac Paraclito, in saeculorum saecula. Amen."
    ]
  },
  "tantum_ergo_portugues": {
    "edition": "Tantum ergo, pp. 538–539 · William Gahan, The Complete Manual of Catholic Piety",
    "reference": "https://www.gutenberg.org/files/62988/old/62988-h/62988-h.htm",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Adoremos, inclinados, tão grande Sacramento. Ceda a antiga figura ao novo rito. A fé dê o que os sentidos não alcançam.",
      "Ao que gera e ao que é gerado, louvor e júbilo, salvação e honra, força e bênção. Ao que procede de ambos seja dado o mesmo louvor. Amém."
    ]
  },
  "latin_tantum_ergo": {
    "edition": "Tantum ergo, pp. 538–539 · William Gahan, The Complete Manual of Catholic Piety",
    "reference": "https://www.gutenberg.org/files/62988/old/62988-h/62988-h.htm",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Tantum ergo Sacramentum veneremur cernui; et antiquum documentum novo cedat ritui; praestet fides supplementum sensuum defectui. Genitori Genitoque laus et iubilatio, salus, honor, virtus quoque sit et benedictio; procedenti ab utroque compar sit laudatio. Amen."
    ]
  },
  "alma_de_cristo": {
    "edition": "Anima Christi · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Alma de Cristo, fazei-me santo. Corpo de Cristo, salvai-me. Sangue de Cristo, inflamai-me. Água do lado de Cristo, lavai-me. Paixão de Cristo, sustentai-me. Bom Jesus, escutai-me. Acolhei-me dentro de vossas chagas. Não me deixeis separar de Vós. Defendei-me do inimigo maligno. Na hora da morte, chamai-me e mandai que eu vá a Vós, para louvar-Vos com os vossos santos por todos os séculos. Amém."
    ]
  },
  "latin_anima_christi": {
    "edition": "Anima Christi · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Anima Christi, sanctifica me. Corpus Christi, salva me. Sanguis Christi, inebria me. Aqua lateris Christi, lava me. Passio Christi, conforta me. O bone Iesu, exaudi me. Intra tua vulnera absconde me. Ne permittas me separari a te. Ab hoste maligno defende me. In hora mortis meae voca me, et iube me venire ad te, ut cum Sanctis tuis laudem te in saecula saeculorum. Amen."
    ]
  },
  "anjo_guarda": {
    "edition": "Angele Dei · fórmula latina tradicional documentada no apêndice do Compêndio",
    "reference": "https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_sv.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Anjo de Deus, que sois meu guardião, a bondade divina me confiou a vós. Neste dia iluminai-me, protegei-me, guiai-me e governai-me. Amém."
    ]
  },
  "sao_bento_protecao": {
    "edition": "Inscrição tradicional da medalha de São Bento · manuscrito de 1415, documentado pela Ordem de São Bento",
    "reference": "https://archive.osb.org/gen/patterson/05letters.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Seja a santa cruz minha luz e o dragão jamais meu guia. Afasta-te, Satanás. Não me proponhas vaidades. É mau o que ofereces. Bebe tu mesmo o teu veneno. Amém."
    ]
  },
  "latin_crux_sancti_benedicti": {
    "edition": "Inscrição tradicional da medalha de São Bento · manuscrito de 1415, documentado pela Ordem de São Bento",
    "reference": "https://archive.osb.org/gen/patterson/05letters.html",
    "status": "dominio_publico",
    "scope": "Fórmula histórica em latim. Não utiliza traduções modernas.",
    "paragraphs": [
      "Crux sacra sit mihi lux; non draco sit mihi dux. Vade retro, Satana; numquam suade mihi vana. Sunt mala quae libas; ipse venena bibas."
    ]
  },
  "ato_fe": {
    "edition": "Ato de fé · Thomas L. Kinkead, An Explanation of the Baltimore Catechism (1891)",
    "reference": "https://www.gutenberg.org/cache/epub/14554/pg14554-images.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Meu Deus, creio no que revelastes e no que a Igreja ensina, porque sois verdadeiro e não podeis enganar. Que a minha vida seja fiel ao que hoje professo. Amém."
    ]
  },
  "ato_esperanca": {
    "edition": "Ato de esperança · Thomas L. Kinkead, An Explanation of the Baltimore Catechism (1891)",
    "reference": "https://www.gutenberg.org/cache/epub/14554/pg14554-images.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Meu Deus, confio em vossa bondade e em vossas promessas. Pelos méritos de Jesus Cristo, espero o perdão, a graça para viver segundo a vossa vontade e a alegria da vida eterna. Amém."
    ]
  },
  "ato_caridade": {
    "edition": "Ato de caridade · Thomas L. Kinkead, An Explanation of the Baltimore Catechism (1891)",
    "reference": "https://www.gutenberg.org/cache/epub/14554/pg14554-images.html",
    "status": "autorizada",
    "scope": "Tradução própria do Brisa a partir do testemunho histórico.",
    "paragraphs": [
      "Meu Deus, quero amar-Vos acima de tudo, porque sois infinitamente bom. Por amor de Vós, quero o bem do meu próximo como quero o meu. Ensinai-me a amar também quem me trata mal. Amém."
    ]
  }
};
