const firstReading = {
  kind: 'reading',
  title: 'Primeira leitura',
  reference: 'Teste 1,1–3.5a',
  paragraphs: [['Xt.1.1-3'], ['Xt.1.5a']],
};
const psalm = {
  kind: 'psalm',
  title: 'Salmo responsorial',
  reference: 'Teste 2,1',
  paragraphs: [['Xt.2.1']],
};
const gospel = {
  kind: 'gospel',
  title: 'Evangelho',
  reference: 'Teste 3,1',
  paragraphs: [['Xt.3.1']],
};
const dayForm = {
  id: 'dia',
  name: 'Formulário fictício do dia',
  referenceSource: 'https://example.invalid/revisao-ficticia',
  readings: [firstReading, psalm, gospel],
};

export const fictionalCatalog = {
  coverage: { from: '2026-12-12', to: '2026-12-13' },
  edition: 'Edição fictícia de teste',
  editionCredit: 'Crédito fictício da edição',
  calendarCredit: 'Crédito fictício do calendário',
  verses: {
    'Xt.1.1': 'Texto fictício do primeiro versículo.',
    'Xt.1.2': 'Texto fictício do segundo versículo.',
    'Xt.1.3': 'Texto fictício do terceiro versículo.',
    'Xt.1.5a': 'Fragmento fictício em outro parágrafo.',
    'Xt.2.1': 'Resposta fictícia do salmo.',
    'Xt.3.1': 'Texto fictício do Evangelho.',
    'Xt.3.2': 'Texto fictício do formulário alternativo.',
  },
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
