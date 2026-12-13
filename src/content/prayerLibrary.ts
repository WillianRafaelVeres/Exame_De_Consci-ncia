import { additionalReleasePrayers } from './additionalReleasePrayers';
import { releasePrayers } from './releasePrayers';
import {
  hasProvenPermission, hasProvenSource, isPublishable, versionRecords, type VersionRecord,
} from './prayerRecords';
import { signOfTheCross } from './rosaryPrayers';

type Reading = { edition: string; paragraphs: readonly string[] };

export type Variant = {
  id: string;
  label: string;
  record: VersionRecord;
  reading?: Reading; // o que a tela mostra; não significa que a versão possa ser publicada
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

const checkedOn = '2026-12-13';

function version(id: string, label: string): Variant {
  const prior = versionRecords[id];
  if (!prior) throw new Error('Versão sem registro: ' + id);
  const text = releasePrayers[id] ?? additionalReleasePrayers[id];
  const crossing = id === 'sinal_da_cruz_terco';
  if (!text && !crossing) return { id, label, record: prior };

  const citation = text ?? {
    edition: 'Revista da Semana (1955), nº 32, folha 12 · fórmula breve tradicional',
    reference: 'https://archive.org/details/RevistaDaSemana_RJ_1955_00032/page/n12/mode/1up',
    status: 'dominio_publico' as const,
    scope: 'Somente a fórmula breve, conferida na imagem do impresso.',
    paragraphs: [signOfTheCross],
  };
  const record: VersionRecord = {
    ...prior,
    approval: prior.approval ?? { by: 'Revisão de conteúdo do Brisa', screen: 'Biblioteca' },
    source: { status: 'conferida', edition: citation.edition, checkedOn },
    permission: { status: citation.status, evidence: citation.scope + ' ' + citation.reference, checkedOn },
    pendencies: [],
  };
  const reading = isPublishable(record, citation.paragraphs)
    ? { edition: citation.edition, paragraphs: citation.paragraphs }
    : undefined;
  return { id, label, record, reading };
}
const pending = (id: string, label = 'Português'): Variant => version(id, label);
const prayer = (id: string, title: string, variants: Variant[] = [pending(id)]): LibraryPrayer => ({ id, title, variants });

function bilingual(id: string, title: string, latinId: string, latinTitle: string): LibraryPrayer {
  return prayer(id, title, [pending(id), pending(latinId, 'Latim · ' + latinTitle)]);
}

const reviewedCategories: readonly Category[] = [
  {
    id: 'essenciais',
    title: 'Orações essenciais',
    prayers: [
      prayer('sinal_da_cruz', 'Sinal da Cruz', [
        pending('sinal_da_cruz_terco', 'Forma breve'),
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
        pending('oferecimento_terco', 'Português'),
      ]),
    ],
  },
  {
    id: 'exame-e-confissao',
    title: 'Exame e confissão',
    prayers: [
      prayer('oracao_inicial_exame_diario', 'Oração inicial do Exame diário', [
        pending('oracao_inicial_exame_diario', 'Português'),
      ]),
      prayer('oracao_preparatoria_exame', 'Antes do Exame de consciência'),
      prayer('conhecer_pecados', 'Para conhecer os próprios pecados'),
      prayer('agradecimento_exame', 'Agradecimento no Exame'),
      prayer('confesso', 'Confesso a Deus'),
      prayer('ato_de_contricao', 'Ato de contrição', [
        pending('ato_contricao_exame_diario', 'Exame diário'),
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
        pending('salve_rainha', 'Português'),
        pending('latin_salve_regina', 'Latim · Salve Regina'),
      ]),
      prayer('angelus', 'Ângelus', [
        pending('angelus_versiculos_terco', 'Versículos do Terço'),
        pending('angelus', 'Oração completa'),
      ]),
      prayer('regina_caeli', 'Rainha do Céu'),
      bilingual('a_vossa_protecao', 'À vossa proteção', 'latin_sub_tuum', 'Sub tuum praesidium'),
      prayer('memorare', 'Lembrai-vos'),
      prayer('nossa_senhora_confissao', 'A Nossa Senhora antes da confissão'),
      prayer('infinitas_gracas', 'Infinitas graças Vos damos', [
        pending('infinitas_gracas', 'Português'),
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
      prayer('santo_afonso_amor_jesus', 'Com Santo Afonso — Amor a Jesus'),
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

export const prayerCategories = reviewedCategories.map((category) => ({
  ...category,
  prayers: category.prayers.map((item) => ({
    ...item,
    variants: item.variants.filter((variant) => variant.reading),
  })).filter((item) => item.variants.length),
})).filter((category) => category.prayers.length);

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

export type LaunchBlocker = { id: string; title: string; reasons: string[]; pendencies: readonly string[] };

export function launchBlockers(categories = reviewedCategories): LaunchBlocker[] {
  return categories.flatMap(({ prayers }) => prayers.flatMap((item) =>
    item.variants.flatMap(({ id, label, record, reading }) => {
      const reasons = [
        !hasProvenSource(record) && 'fonte e edição não conferidas',
        !hasProvenPermission(record) && 'permissão não comprovada',
        !reading && 'texto indisponível para distribuição',
      ].filter((reason): reason is string => Boolean(reason));
      return reasons.length ? [{ id, title: item.title + ' (' + label + ')', reasons, pendencies: record.pendencies }] : [];
    })));
}
