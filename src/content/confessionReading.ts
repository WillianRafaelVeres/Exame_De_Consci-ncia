import { fullExamContent, type ExamSource } from '../data/examContent';

// As chaves e os textos legados continuam disponíveis para identificar registros antigos.
const preceptQuestions = new Map([
  ['p_confissao_anual', 'Deixei passar mais de um ano sem confessar os pecados graves de que tinha consciência?'],
  ['p_comunhao_pascal', 'Deixei de comungar pelo menos uma vez no ano, normalmente no tempo pascal?'],
  ['p_jejum', 'Quando estava obrigado, deixei de jejuar na Quarta-feira de Cinzas ou na Sexta-feira Santa sem motivo justo?'],
]);

const guidance = 'Conte isso ao padre na próxima confissão. Ele pode orientar você sobre como proceder.';

export const confessionReadingSources: ExamSource[] = fullExamContent.map((source) => {
  const questions = source.questions.filter((question) => !question.audience?.length);

  if (source.type === 'church_precept') {
    return {
      ...source,
      explanation: 'Uma revisão da vida sacramental e dos dias de penitência.',
      virtue: 'fidelidade e obediência filial',
      questions: questions.map((question) => ({
        ...question,
        text: preceptQuestions.get(question.id) ?? question.text,
      })),
    };
  }

  if (source.type === 'confession') {
    return {
      ...source,
      explanation: 'Retome a última confissão com confiança.',
      questions: questions.map((question) => question.id === 'uc_omiti'
        ? { ...question, hint: { text: guidance, show: 'checked' } }
        : question),
    };
  }

  return { ...source, questions };
});
