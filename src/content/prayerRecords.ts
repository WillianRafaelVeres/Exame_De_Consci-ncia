// Registro de cada versão da Biblioteca: língua, aprovação editorial, fonte/edição e permissão.
// Aprovar um texto em tela não prova de onde ele veio nem que pode ser publicado: são três campos.
// As fontes vêm da triagem de 12/12/2026 («Fontes da Biblioteca de Orações do Brisa»); nenhuma foi
// comparada palavra por palavra com o texto do app, por isso nenhuma está como conferida. As edições
// antigas foram lidas em OCR sem correção: conferir contra a imagem da página antes de usar.

export type PrayerLanguage = 'pt-BR' | 'la';

export type Source =
  | { status: 'conferida'; edition: string; checkedOn: string }
  | { status: 'candidata'; candidates: readonly string[] } // edição datada, falta comparar
  | { status: 'so_referencia'; reference: string } // serve para conferir, falta edição para copiar
  | { status: 'nao_encontrada' } // pesquisada, nada utilizável
  | { status: 'nao_pesquisada' };

export type Permission =
  | { status: 'pendente' }
  | { status: 'dominio_publico' | 'autorizada'; evidence: string; checkedOn: string };

export type VersionRecord = {
  language: PrayerLanguage;
  approval: { by: string; screen: string } | null;
  source: Source;
  permission: Permission;
  pendencies: readonly string[];
};

// Aprovadas por Rafael em tela antes desta regra. Continuam legíveis; impedem o lançamento
// até terem fonte e permissão. Não acrescentar identificadores aqui.
export const screenApprovedIds: readonly string[] = [
  'sinal_da_cruz_terco',
  'oferecimento_terco',
  'oracao_inicial_exame_diario',
  'ato_contricao_exame_diario',
  'salve_rainha',
  'angelus_versiculos_terco',
  'infinitas_gracas',
];

const filled = (value: unknown) => typeof value === 'string' && value.trim().length > 0;

export function hasProvenSource({ source }: VersionRecord): boolean {
  return source.status === 'conferida' && filled(source.edition) && filled(source.checkedOn);
}

export function hasProvenPermission({ permission }: VersionRecord): boolean {
  return permission.status !== 'pendente' && filled(permission.evidence) && filled(permission.checkedOn);
}

export function isPublishable(id: string, record: VersionRecord, paragraphs: readonly string[]): boolean {
  if (!paragraphs.length || !paragraphs.every(filled)) return false;
  if (!record.approval || !filled(record.approval.by) || !filled(record.approval.screen)) return false;
  return screenApprovedIds.includes(id) || (hasProvenSource(record) && hasProvenPermission(record));
}

const candidate = (...candidates: string[]): Source => ({ status: 'candidata', candidates });
const referenceOnly = (reference: string): Source => ({ status: 'so_referencia', reference });
const notFound: Source = { status: 'nao_encontrada' };
const notSearched: Source = { status: 'nao_pesquisada' };

const entry = (language: PrayerLanguage, source: Source, pendencies: string[], screen?: string): VersionRecord => ({
  language,
  approval: screen ? { by: 'Rafael', screen } : null,
  source,
  permission: { status: 'pendente' },
  pendencies,
});
const pt = (source: Source, ...pendencies: string[]) => entry('pt-BR', source, pendencies);
const latin = (source: Source, ...pendencies: string[]) => entry('la', source, pendencies);
const onScreen = (screen: string, source: Source, ...pendencies: string[]) =>
  entry('pt-BR', source, ['Registrar permissão de uso', ...pendencies], screen);

const ancora = 'Ancora de Salvação, 1880 (português de Portugal)';
const catechisms = ['Catecismo do Patriarchado, 1865', 'Compêndio da doutrina cristã, 1800'];
const latinAppendix = referenceOnly('Compêndio do Catecismo, apêndice (vatican.va, uso restrito)');
const latinCatechism = referenceOnly('Catecismo em latim e apêndice do Compêndio (vatican.va, uso restrito)');
const oldForms = 'As formas antigas trazem «Padre» em vez de «Pai»';
const latinPending = 'Tomar o texto de edição antiga impressa, não do site';
const unsearched = 'Pesquisar fonte e edição';

export const versionRecords: Readonly<Record<string, VersionRecord>> = {
  // Orações essenciais
  sinal_da_cruz_terco: onScreen('Oferecimento do Terço', candidate(...catechisms), 'Comparar com a fonte candidata', oldForms),
  sinal_da_cruz: pt(candidate(...catechisms), 'Confirmar a redação atual', oldForms),
  pai_nosso: pt(notFound, 'Forma com «ofensas» sem fonte em domínio público; pede autorização da CNBB ou parecer',
    'As edições datadas (1800 a 1929) trazem «dívidas»'),
  latin_pater_noster: latin(latinCatechism, latinPending),
  ave_maria: pt(candidate(...catechisms, 'Diario do Christão, 1869'), 'Comparar palavra por palavra'),
  latin_ave_maria: latin(latinAppendix, latinPending),
  gloria_ao_pai: pt(candidate(...catechisms), 'Conferir a segunda metade', oldForms),
  latin_gloria_patri: latin(latinAppendix, latinPending),
  credo_apostolico: pt(candidate(...catechisms), 'Comparação completa', oldForms),
  latin_symbolum_apostolorum: latin(latinCatechism, latinPending),
  latin_symbolum_nicaenum: latin(latinCatechism, latinPending),
  oferecimento_terco: onScreen('Oferecimento do Terço', notFound,
    'Forma popular sem impressão em domínio público; registrar autoria'),

  // Exame e confissão
  oracao_inicial_exame_diario: onScreen('Exame diário', notSearched, 'Registrar a autoria'),
  oracao_preparatoria_exame: pt(notSearched, unsearched),
  conhecer_pecados: pt(notSearched, unsearched),
  agradecimento_exame: pt(notSearched, unsearched),
  confesso: pt(notFound, 'Texto em uso é o do Missal; pede permissão da CNBB'),
  ato_contricao_exame_diario: onScreen('Exame diário', notSearched, 'Registrar a autoria'),
  ato_contricao_tradicional: pt(notFound, 'Informar as primeiras palavras da forma e pesquisar de novo'),
  ato_contricao_breve: pt(notFound, 'Informar as primeiras palavras da forma e pesquisar de novo'),
  antes_confissao: pt(notSearched, unsearched),
  vencer_vergonha: pt(notSearched, unsearched),
  bom_proposito: pt(notSearched, unsearched),
  depois_confissao: pt(notSearched, unsearched),
  acao_gracas_confissao: pt(notSearched, unsearched),

  // Nossa Senhora
  salve_rainha: onScreen('Encerramento do Terço', candidate(ancora),
    'A fonte de 1880 não traz «sempre»', '«Rogai por nós» é versículo à parte da antífona'),
  latin_salve_regina: latin(latinAppendix, latinPending),
  angelus_versiculos_terco: onScreen('Orações iniciais do Terço', candidate(ancora), 'Comparar com a fonte candidata'),
  angelus: pt(candidate(ancora), 'Comparar com a fonte candidata'),
  regina_caeli: pt(candidate(ancora), 'Conferir versículo e oração finais'),
  a_vossa_protecao: pt(notSearched, unsearched),
  latin_sub_tuum: latin(notSearched, unsearched),
  memorare: pt(notSearched, unsearched),
  nossa_senhora_confissao: pt(notSearched, unsearched),
  infinitas_gracas: onScreen('Encerramento do Terço', candidate('Caminho Reto (Claret), imprimatur 1944'),
    'A fonte de 1944 traz «soberana Princesa», não «Rainha»',
    'Conferir título e autor do exemplar: o endereço citado na triagem indica outro livro'),

  // Espírito Santo
  vinde_espirito_santo: pt(referenceOnly('Chave do Céu, ano incerto (provavelmente 1934)'), 'Datar o exemplar'),
  espirito_santo_luz: pt(notSearched, unsearched),
  latin_veni_creator: latin(referenceOnly('Edições do Vaticano, divergentes em número de estrofes'),
    'Ver a Liturgia Horarum e escolher a forma'),

  // Eucaristia
  comunhao_espiritual_santo_afonso: pt(candidate('Visitas ao Santíssimo, Lisboa, 1858'), 'Redação antiga'),
  adoracao_santissimo: pt(notSearched, unsearched),
  tantum_ergo_portugues: pt(notFound, 'Versão cantada está no Missal brasileiro; pede licença da CNBB',
    'Há versões métricas de 1858 e 1880, que não são a cantada'),
  latin_tantum_ergo: latin(referenceOnly('Só a atribuição a Santo Tomás de Aquino, sem texto de referência'), latinPending),
  alma_de_cristo: pt(notSearched, unsearched),
  latin_anima_christi: latin(notSearched, unsearched),

  // Santos, anjos e proteção
  anjo_guarda: pt(candidate(ancora, 'Chave do Céu, ano incerto'), 'Revisar o OCR contra a página'),
  sao_miguel: pt(notFound, 'Só achada a forma «protegei-nos»; buscar impressão anterior a 1956'),
  latin_sancte_michael: latin(candidate('Acta Sanctae Sedis 23 (forma longa, 1890)',
    'Nouvelle Revue Théologique 18 (forma curta, 1886)'), 'Não datar como 1884',
    'Ato oficial da forma curta não localizado'),
  sao_bento_protecao: pt(notFound, 'Sem origem rastreável',
    'A triagem sugere o latim da medalha e tradução própria; decisão pendente'),
  latin_crux_sancti_benedicti: latin(notFound, 'Usar o latim da medalha, ainda sem edição registrada'),
  sao_jose: pt(referenceOnly('Chave do Céu, sem data firme'), 'Datar o exemplar; a oração de Patris corde é protegida',
    'Há um «Lembrai-vos» a São José na Ancora de 1880, sem fonte latina'),
  latin_oratio_sancti_benedicti: latin(notSearched, unsearched),
  sao_francisco_instrumento_paz: pt(candidate('Revista da Semana, 1950'),
    'Não é de São Francisco; primeiro tradutor desconhecido'),
  santo_inacio_tomai_senhor: pt(notSearched, unsearched),
  santo_agostinho_conhecer: pt(notSearched, unsearched),
  sao_tomas_estudo: pt(notSearched, unsearched),
  santo_afonso_amor_jesus: pt(notSearched, unsearched),

  // Fé e vida espiritual
  ato_fe: pt(candidate('Novas Horas Marianas, 1888'), 'Há pelo menos três fórmulas diferentes; escolher uma'),
  ato_esperanca: pt(candidate('Novas Horas Marianas, 1888'), 'Há pelo menos três fórmulas diferentes; escolher uma'),
  ato_caridade: pt(candidate('Novas Horas Marianas, 1888'), 'Há pelo menos três fórmulas diferentes; escolher uma'),
  perseveranca: pt(notSearched, unsearched),
  pedindo_pureza: pt(notSearched, unsearched),
};
