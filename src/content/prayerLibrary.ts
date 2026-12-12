import { contritionPrayer, openingPrayer } from './examPrayers';
import {
  hasProvenPermission, hasProvenSource, isPublishable, screenApprovedIds, versionRecords, type VersionRecord,
} from './prayerRecords';
import { rosaryAngelus, rosaryOffering, rosaryThanksgiving, salveRainhaParagraphs, signOfTheCross } from './rosaryPrayers';

type Reading = { edition: string; paragraphs: readonly string[] };

export type Variant = {
  id: string;
  label: string;
  record: VersionRecord;
  reading?: Reading; // presente só quando a versão pode ser publicada
};

export type LibraryPrayer = {
  id: string;
  title: string;
  variants: readonly Variant[];
};

type Category = {
  id: string;
  title: string;
  prayers: readonly LibraryPrayer[];
};

// Toda versão passa por aqui: texto sem direito de publicação não chega à tela.
function version(id: string, label: string, reading?: Reading): Variant {
  const record = versionRecords[id];
  if (!record) throw new Error('Versão sem registro: ' + id);
  const publish = reading && isPublishable(id, record, reading.paragraphs);
  return publish ? { id, label, record, reading } : { id, label, record };
}
const pending = (id: string, label = 'Português'): Variant => version(id, label);
const approved = (id: string, label: string, edition: string, paragraphs: readonly string[]): Variant =>
  version(id, label, { edition, paragraphs });
const prayer = (id: string, title: string, variants: Variant[] = [pending(id)]): LibraryPrayer => ({ id, title, variants });

function bilingual(id: string, title: string, latinId: string, latinTitle: string): LibraryPrayer {
  return prayer(id, title, [pending(id), pending(latinId, 'Latim · ' + latinTitle)]);
}

export const prayerCategories: readonly Category[] = [
  {
    id: 'essenciais',
    title: 'Orações essenciais',
    prayers: [
      prayer('sinal_da_cruz', 'Sinal da Cruz', [
        approved('sinal_da_cruz_terco', 'Forma breve', 'Oferecimento do Terço', [signOfTheCross]),
        pending('sinal_da_cruz', 'Com invocação inicial'),
      ]),
      bilingual('pai_nosso', 'Pai-Nosso', 'latin_pater_noster', 'Pater noster'),
      bilingual('ave_maria', 'Ave-Maria', 'latin_ave_maria', 'Ave Maria'),
      bilingual('gloria_ao_pai', 'Glória ao Pai', 'latin_gloria_patri', 'Gloria Patri'),
      bilingual('credo_apostolico', 'Credo dos Apóstolos', 'latin_symbolum_apostolorum', 'Symbolum Apostolorum'),
      prayer('latin_symbolum_nicaenum', 'Credo Niceno-Constantinopolitano', [
        pending('latin_symbolum_nicaenum', 'Latim'),
      ]),
      prayer('oferecimento_terco', 'Oferecimento do Terço', [
        approved('oferecimento_terco', 'Português', 'Oferecimento do Terço', rosaryOffering),
      ]),
    ],
  },
  {
    id: 'exame-e-confissao',
    title: 'Exame e confissão',
    prayers: [
      prayer('oracao_inicial_exame_diario', 'Oração inicial do Exame diário', [
        approved('oracao_inicial_exame_diario', 'Português', 'Exame diário', openingPrayer.split('\n\n')),
      ]),
      prayer('oracao_preparatoria_exame', 'Antes do Exame de consciência'),
      prayer('conhecer_pecados', 'Para conhecer os próprios pecados'),
      prayer('agradecimento_exame', 'Agradecimento no Exame'),
      prayer('confesso', 'Confesso a Deus'),
      prayer('ato_de_contricao', 'Ato de contrição', [
        approved('ato_contricao_exame_diario', 'Exame diário', 'Exame diário', contritionPrayer.split('\n\n')),
        pending('ato_contricao_tradicional', 'Tradicional'),
        pending('ato_contricao_breve', 'Breve'),
      ]),
      prayer('antes_confissao', 'Antes da confissão'),
      prayer('vencer_vergonha', 'Para vencer a vergonha'),
      prayer('bom_proposito', 'Por firme propósito'),
      prayer('depois_confissao', 'Depois da confissão'),
      prayer('acao_gracas_confissao', 'Ação de graças após a confissão'),
    ],
  },
  {
    id: 'nossa-senhora',
    title: 'Nossa Senhora',
    prayers: [
      prayer('salve_rainha', 'Salve-Rainha', [
        approved('salve_rainha', 'Português', 'Encerramento do Terço', salveRainhaParagraphs),
        pending('latin_salve_regina', 'Latim · Salve Regina'),
      ]),
      prayer('angelus', 'Ângelus', [
        approved('angelus_versiculos_terco', 'Versículos do Terço', 'Orações iniciais do Terço', rosaryAngelus.map((pair) => pair.join('\n'))),
        pending('angelus', 'Oração completa'),
      ]),
      prayer('regina_caeli', 'Rainha do Céu'),
      bilingual('a_vossa_protecao', 'À vossa proteção', 'latin_sub_tuum', 'Sub tuum praesidium'),
      prayer('memorare', 'Lembrai-vos'),
      prayer('nossa_senhora_confissao', 'A Nossa Senhora antes da confissão'),
      prayer('infinitas_gracas', 'Infinitas graças Vos damos', [
        approved('infinitas_gracas', 'Português', 'Encerramento do Terço', [rosaryThanksgiving]),
      ]),
    ],
  },
  {
    id: 'espirito-santo',
    title: 'Espírito Santo',
    prayers: [
      prayer('vinde_espirito_santo', 'Vinde, Espírito Santo'),
      prayer('espirito_santo_luz', 'Luz para a consciência'),
      prayer('latin_veni_creator', 'Veni Creator Spiritus', [pending('latin_veni_creator', 'Latim')]),
    ],
  },
  {
    id: 'eucaristia',
    title: 'Eucaristia',
    prayers: [
      prayer('comunhao_espiritual_santo_afonso', 'Comunhão espiritual'),
      prayer('adoracao_santissimo', 'Adoração ao Santíssimo Sacramento'),
      bilingual('tantum_ergo_portugues', 'Tão Sublime Sacramento', 'latin_tantum_ergo', 'Tantum ergo'),
      bilingual('alma_de_cristo', 'Alma de Cristo', 'latin_anima_christi', 'Anima Christi'),
    ],
  },
  {
    id: 'santos-anjos-e-protecao',
    title: 'Santos, anjos e proteção',
    prayers: [
      prayer('anjo_guarda', 'Santo Anjo do Senhor'),
      bilingual('sao_miguel', 'São Miguel Arcanjo', 'latin_sancte_michael', 'Sancte Michael Archangele'),
      bilingual('sao_bento_protecao', 'São Bento — Cruz Sagrada', 'latin_crux_sancti_benedicti', 'Crux Sancti Patris Benedicti'),
      prayer('sao_jose', 'A São José'),
      prayer('latin_oratio_sancti_benedicti', 'Oração a São Bento', [pending('latin_oratio_sancti_benedicti', 'Latim')]),
      prayer('sao_francisco_instrumento_paz', 'Oração pela paz'),
      prayer('santo_inacio_tomai_senhor', 'Santo Inácio — Tomai, Senhor'),
      prayer('santo_agostinho_conhecer', 'Santo Agostinho — Conhecer a Deus'),
      prayer('sao_tomas_estudo', 'São Tomás de Aquino — Antes do estudo'),
      prayer('santo_afonso_amor_jesus', 'Santo Afonso — Amor a Jesus'),
    ],
  },
  {
    id: 'fe-e-vida-espiritual',
    title: 'Fé e vida espiritual',
    prayers: [
      prayer('ato_fe', 'Ato de fé'),
      prayer('ato_esperanca', 'Ato de esperança'),
      prayer('ato_caridade', 'Ato de caridade'),
      prayer('perseveranca', 'Pedindo perseverança'),
      prayer('pedindo_pureza', 'Pedindo pureza'),
    ],
  },
];

const legacyCategoryIds = new Map([
  ['oracoes tradicionais', 'essenciais'],
  ['antes do exame', 'exame-e-confissao'],
  ['antes da confissao', 'exame-e-confissao'],
  ['depois da confissao', 'exame-e-confissao'],
  ['ato de contricao', 'exame-e-confissao'],
  ['oracoes dos santos', 'santos-anjos-e-protecao'],
  ['protecao', 'santos-anjos-e-protecao'],
  ['virtudes teologais', 'fe-e-vida-espiritual'],
  ['perseveranca e pureza', 'fe-e-vida-espiritual'],
]);

const normalizeLabel = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

export function findPrayerCategory(value: string | undefined): Category | undefined {
  if (typeof value !== 'string') return undefined;
  const key = normalizeLabel(value);
  const id = legacyCategoryIds.get(key) ?? key;
  return prayerCategories.find((category) => category.id === id || normalizeLabel(category.title) === key);
}

const languageNames = { 'pt-BR': 'Português', la: 'Latim' } as const;

// As duas linhas que a tela mostra sobre a versão escolhida: revisão e, abaixo, língua e fonte.
// Situação da permissão e notas de pesquisa são internas: ficam no registro e na conferência.
export function versionNotes({ record, reading }: Variant): { status: string; detail: string } {
  const edition = record.source.status === 'conferida' && hasProvenSource(record)
    ? record.source.edition
    : 'fonte e edição ainda não confirmadas';
  return {
    status: reading ? 'Versão aprovada · ' + reading.edition : 'Esta versão está em revisão.',
    detail: languageNames[record.language] + ' · ' + edition,
  };
}

export type LaunchBlocker = { id: string; title: string; reasons: string[]; pendencies: readonly string[] };

// Textos que o app já mostra e que não podem ir a lançamento como estão. As sete aprovadas contam
// sempre: o Terço e o Exame as mostram sem passar pela Biblioteca.
export function launchBlockers(categories = prayerCategories): LaunchBlocker[] {
  return categories.flatMap((category) => category.prayers.flatMap((item) =>
    item.variants.filter((variant) => variant.reading || screenApprovedIds.includes(variant.id)).flatMap(({ id, label, record }) => {
      const reasons = [
        !hasProvenSource(record) && 'fonte e edição não conferidas',
        !hasProvenPermission(record) && 'permissão não comprovada',
      ].filter((reason): reason is string => Boolean(reason));
      return reasons.length ? [{ id, title: item.title + ' (' + label + ')', reasons, pendencies: record.pendencies }] : [];
    })));
}
