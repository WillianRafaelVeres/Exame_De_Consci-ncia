// Usado exclusivamente pelos testes. Nenhum destes dias integra o acervo.
const confirmed = (value) => ({ value, status: 'conferido', sourceId: 'f1' });
const notApplicable = { value: null, status: 'nao_se_aplica' };
const celebration = (id, title, rank, colors) => ({
  id,
  title: confirmed(title),
  rank: confirmed(rank),
  colors: confirmed(colors),
});

export const calendarFixture = {
  schemaVersion: 1,
  calendarId: 'roman-current-br',
  packageVersion: 'teste-1',
  synthetic: true,
  usageClearance: { status: 'pendente', note: 'Exemplo fictício' },
  sources: [
    {
      id: 'f1', kind: 'ficticia', title: 'Fonte Fictícia', edition: '2098',
      reference: 'p. 0', accessedOn: '2098-01-01',
    },
  ],
  coverage: [{ from: '2098-12-31', to: '2099-01-01' }, { from: '2099-01-04', to: '2099-01-04' }],
  days: {
    '2098-12-31': {
      principal: celebration('alfa', 'Celebração Fictícia Alfa', 'festa', ['branco']),
      optional: [],
      season: { ...confirmed('natal'), status: 'derivado', note: 'Regra fictícia' },
      seasonWeek: notApplicable,
    },
    '2099-01-01': {
      principal: {
        ...celebration('beta', 'Celebração Fictícia Beta', 'solenidade', ['branco']),
        colors: { value: null, status: 'nao_confirmado' },
      },
      optional: null,
      season: confirmed('natal'),
      seasonWeek: notApplicable,
    },
    '2099-01-04': {
      principal: celebration('gama', 'Celebração Fictícia Gama', 'domingo', ['rosa', 'roxo']),
      optional: [celebration('delta', 'Memória Fictícia Delta', 'memoria_facultativa', ['branco'])],
      season: confirmed('advento'),
      seasonWeek: confirmed(3),
    },
  },
};

export function fixtureWithClearance() {
  const catalog = structuredClone(calendarFixture);
  catalog.synthetic = false;
  catalog.usageClearance = { status: 'autorizado', note: 'Evidência fictícia para teste do validador' };
  catalog.sources[0].kind = 'diretorio';
  return catalog;
}
