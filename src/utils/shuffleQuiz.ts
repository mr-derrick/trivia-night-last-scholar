import { FinalRound, Question, Quiz } from '../types';

export function shuffleArray<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function shuffleQuestionOptions(q: Question): Question {
  const indexed = q.options.map((text, idx) => ({
    text,
    isCorrect: idx === q.correctIndex
  }));
  const shuffled = shuffleArray(indexed);
  const newCorrectIndex = shuffled.findIndex((item) => item.isCorrect);
  return {
    ...q,
    options: [
      shuffled[0].text,
      shuffled[1].text,
      shuffled[2].text,
      shuffled[3].text
    ],
    correctIndex: newCorrectIndex === -1 ? 0 : newCorrectIndex
  };
}

export function shuffleQuizForGame(quiz: Quiz, fallbackFinalRounds: FinalRound[]): Quiz {
  const baseFinal = quiz.finalRounds?.length ? quiz.finalRounds : fallbackFinalRounds;
  const shuffledQuestions = shuffleArray(quiz.questions).map(shuffleQuestionOptions);
  const shuffledFinalRounds = shuffleArray(baseFinal).map((fr) => ({
    ...fr,
    statements: shuffleArray(fr.statements.map((s) => ({ ...s })))
  }));

  return {
    ...quiz,
    questions: shuffledQuestions,
    finalRounds: shuffledFinalRounds
  };
}
