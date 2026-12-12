const firstReading = {
  kind: 'reading',
  title: 'Primeira leitura',
  reference: 'Teste 1,1–3.5a',
  paragraphs: [['Xt.1.1-3'], ['Xt.1.5a']],
  sourceId: 'ficticia',
  cuts: [{ passage: 'Xt.1.5a', status: 'conferido' }],
};
const psalm = {
  kind: 'psalm',
  title: 'Salmo responsorial',
  reference: 'Teste 2,1',
  paragraphs: [['Xt.2.1']],
  sourceId: 'ficticia',
  canticle: true,
};
const gospel = {
  kind: 'gospel',
  title: 'Evangelho',
  reference: 'Teste 3,1',
  paragraphs: [['Xt.3.1']],
  sourceId: 'ficticia',
};
const dayForm = {
  id: 'dia',
  name: 'Formulário fictício do dia',
  referenceSource: 'https://example.invalid/revisao-ficticia',
  readings: [firstReading, psalm, gospel],
};

export const fictionalSource = {
  id: 'ficticia',
  edition: 'Edição fictícia de teste',
  credit: 'Crédito fictício da edição',
  psalmNumbering: 'vulgate',
  books: { Teste: 'Xt' },
  license: { status: 'autorizado', evidence: 'Autorização fictícia de teste', checkedOn: '2026-12-12' },
  approval: { by: 'Pessoa fictícia', on: '2026-12-12' },
  verses: {
    'Xt.1.1': 'Texto fictício do primeiro versículo.',
    'Xt.1.2': 'Texto fictício do segundo versículo.',
    'Xt.1.3': 'Texto fictício do terceiro versículo.',
    'Xt.1.5a': 'Fragmento fictício em outro parágrafo.',
    'Xt.2.1': 'Resposta fictícia do salmo.',
    'Xt.3.1': 'Texto fictício do Evangelho.',
    'Xt.3.2': 'Texto fictício do formulário alternativo.',
  },
};

// Só para testes: o app e o importador recusam acervos marcados como fictícios.
export const fictionalCatalog = {
  schemaVersion: 2,
  fictional: true,
  coverage: { from: '2026-12-12', to: '2026-12-13' },
  calendarCredit: 'Crédito fictício do calendário',
  sources: [fictionalSource],
  days: [
    {
      date: '2026-12-12',
      title: 'Celebração fictícia para teste do leitor',
      rank: 'Grau fictício',
      season: 'Tempo fictício',
      color: 'white',
      forms: [
        dayForm,
        {
          ...dayForm,
          id: 'alternativo',
          name: 'Formulário fictício alternativo',
          readings: [firstReading, psalm, { ...gospel, reference: 'Teste 3,2', paragraphs: [['Xt.3.2']] }],
        },
      ],
    },
    {
      date: '2026-12-13',
      title: 'Outra celebração fictícia',
      rank: 'Grau fictício',
      season: 'Tempo fictício',
      color: 'violet',
      forms: [dayForm],
    },
  ],
};
