import { plainText, type Block, type Line } from './repository';

function normalized(line: Line): string {
  return plainText(line).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

/** Mantém as linhas e os status do banco ao separar o trecho das Completas. */
export function splitCompletasExam(block: Block) {
  const rubricLa = block.la.findIndex((line) => line.kind === 'rubric' && normalized(line).startsWith('examen conscienti'));
  const rubricPt = block.pt.findIndex((line) => line.kind === 'rubric' && normalized(line).includes('exame de consciencia'));
  const confiteorLa = block.la.findIndex((line) => normalized(line).startsWith('confiteor deo'));
  const confiteorPt = block.pt.findIndex((line) => /^(?:eu me confesso|confesso) a deus\b/.test(normalized(line)));
  if (rubricLa < 0 || rubricPt < 0 || confiteorLa <= rubricLa || confiteorPt <= rubricPt) return null;

  const pater = block.la.slice(rubricLa + 1, confiteorLa).some((line) => normalized(line).startsWith('pater noster,'));
  const paiNosso = block.pt.slice(rubricPt + 1, confiteorPt).some((line) => /^pai[- ]nosso,/.test(normalized(line)));
  if (!pater || !paiNosso) return null;

  return {
    opening: {
      id: block.id, la: block.la.slice(0, rubricLa),
      pt: block.pt.slice(0, rubricPt), ptStatus: block.ptStatus.slice(0, rubricPt),
    },
    exam: {
      id: block.id, la: block.la.slice(rubricLa, confiteorLa),
      pt: block.pt.slice(rubricPt, confiteorPt), ptStatus: block.ptStatus.slice(rubricPt, confiteorPt),
    },
    confiteor: {
      id: block.id, la: block.la.slice(confiteorLa),
      pt: block.pt.slice(confiteorPt), ptStatus: block.ptStatus.slice(confiteorPt),
    },
  };
}
