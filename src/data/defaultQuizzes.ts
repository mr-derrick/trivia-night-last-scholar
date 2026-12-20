import { FinalRound, Quiz, QuizStore } from '../types';

const STORAGE_KEY = 'tmp_classroom_quizzes_v1';

export const DEFAULT_FINAL_ROUNDS: FinalRound[] = [
  {
    prompt: 'Tap ALL statements that are TRUE:',
    statements: [
      { text: 'Water boils at 100°C at sea level', isTrue: true },
      { text: 'The Pacific Ocean is the smallest ocean', isTrue: false },
      { text: 'Humans have 206 bones as adults', isTrue: true }
    ]
  },
  {
    prompt: 'Tap ALL even numbers:',
    statements: [
      { text: '42', isTrue: true },
      { text: '77', isTrue: false },
      { text: '108', isTrue: true }
    ]
  },
  {
    prompt: 'Tap ALL primary colors of light (RGB):',
    statements: [
      { text: 'Red', isTrue: true },
      { text: 'Yellow', isTrue: false },
      { text: 'Blue', isTrue: true }
    ]
  },
  {
    prompt: 'Tap ALL statements that are TRUE:',
    statements: [
      { text: 'Sound travels faster in water than in air', isTrue: true },
      { text: 'Venus is the coldest planet', isTrue: false },
      { text: 'Plants release oxygen during photosynthesis', isTrue: true }
    ]
  }
];

export const DEFAULT_QUIZ_STORE: QuizStore = {
  activeQuizId: 'sample-classroom-mix',
  quizzes: [
    {
      id: 'sample-classroom-mix',
      title: 'Mystery Mix (Sample)',
      description: 'A ready-to-play 8-question sample quiz covering science, logic, and general knowledge.',
      questions: [
        {
          id: 'q1',
          prompt: 'Which planet in our solar system rotates on its side, almost like a rolling ball?',
          options: ['Mars', 'Uranus', 'Jupiter', 'Mercury'],
          correctIndex: 1,
          timeLimit: 20,
          explanation: 'Uranus has an extreme axial tilt of about 98 degrees, likely from a giant ancient collision, so it appears to roll around the Sun on its side.'
        },
        {
          id: 'q2',
          prompt: 'If a rooster lays an egg on top of a slanted barn roof, which way does it roll?',
          options: ['To the left', 'To the right', 'Straight down the middle', "Roosters don't lay eggs"],
          correctIndex: 3,
          timeLimit: 20,
          explanation: 'Roosters are male chickens—only hens lay eggs!'
        },
        {
          id: 'q3',
          prompt: 'Which metal is liquid at normal room temperature?',
          options: ['Mercury', 'Aluminum', 'Copper', 'Zinc'],
          correctIndex: 0,
          timeLimit: 20,
          explanation: 'Mercury melts at -38.8°C, making it the only standard metal that stays liquid at room temperature.'
        },
        {
          id: 'q4',
          prompt: 'What part of a plant absorbs water and minerals from the soil?',
          options: ['Leaves', 'Stem', 'Roots', 'Petals'],
          correctIndex: 2,
          timeLimit: 20,
          explanation: 'Root hairs increase surface area underground to draw water and dissolved minerals up into the stem and leaves.'
        },
        {
          id: 'q5',
          prompt: 'How many hearts does an octopus have?',
          options: ['1', '2', '3', '4'],
          correctIndex: 2,
          timeLimit: 20,
          explanation: 'An octopus has three hearts: two pump blood through its gills, and the third pumps blood to the rest of its body.'
        },
        {
          id: 'q6',
          prompt: 'Which gas do plants mainly take in from the air to make food?',
          options: ['Oxygen', 'Nitrogen', 'Carbon Dioxide', 'Helium'],
          correctIndex: 2,
          timeLimit: 20,
          explanation: 'During photosynthesis, plants absorb carbon dioxide (CO₂) and combine it with water using sunlight to make sugar and release oxygen.'
        },
        {
          id: 'q7',
          prompt: 'What is the hardest naturally occurring mineral on Earth?',
          options: ['Quartz', 'Diamond', 'Obsidian', 'Granite'],
          correctIndex: 1,
          timeLimit: 20,
          explanation: 'Diamond ranks 10 out of 10 on the Mohs hardness scale because its carbon atoms are locked in a rigid 3D crystal lattice.'
        },
        {
          id: 'q8',
          prompt: 'If you freeze 1 liter of water, what happens to its volume?',
          options: ['It shrinks', 'It expands', 'It stays the exact same', 'It evaporates'],
          correctIndex: 1,
          timeLimit: 20,
          explanation: 'Water molecules form an open hexagonal crystal structure when frozen, taking up about 9% more space—which is why ice floats!'
        }
      ],
      finalRounds: DEFAULT_FINAL_ROUNDS
    }
  ]
};

function resolveCorrectIndex(q: any, opts: string[]): number {
  const raw = q.correctIndex ?? q.answerIndex ?? q.correct ?? q.answer ?? q.correctAnswer;
  if (typeof raw === 'number' && Number.isInteger(raw)) {
    return Math.min(3, Math.max(0, raw));
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (/^[0-3]$/.test(trimmed)) return Number(trimmed);
    if (/^[A-Da-d]$/.test(trimmed)) return trimmed.toUpperCase().charCodeAt(0) - 65;
    const matchIdx = opts.findIndex((o) => o.trim().toLowerCase() === trimmed.toLowerCase());
    if (matchIdx !== -1) return matchIdx;
  }
  return 0;
}

export function sanitizeQuiz(raw: any, fallbackIndex = 0): Quiz | null {
  if (!raw || typeof raw !== 'object') return null;
  const rawQuestions = Array.isArray(raw.questions)
    ? raw.questions
    : Array.isArray(raw.items)
    ? raw.items
    : null;
  if (!rawQuestions) return null;

  const questions = rawQuestions
    .filter((q: any) => q && typeof q === 'object')
    .map((q: any, idx: number) => {
      const rawOpts = Array.isArray(q.options)
        ? q.options
        : Array.isArray(q.choices)
        ? q.choices
        : Array.isArray(q.answers)
        ? q.answers
        : [];
      const opts = rawOpts.map((o: any) => String(o ?? ''));
      while (opts.length < 4) opts.push('');
      const fourOpts = [opts[0], opts[1], opts[2], opts[3]] as [string, string, string, string];
      const correctIndex = resolveCorrectIndex(q, fourOpts);
      const rawLimit = Number(q.timeLimit ?? q.time ?? q.seconds);
      const timeLimit = [10, 15, 20, 30].includes(rawLimit) ? rawLimit : 20;
      const exp = q.explanation ?? q.why ?? q.note ?? q.rationale;
      return {
        id: String(q.id || `q-${Date.now()}-${idx}`),
        prompt: String(q.prompt ?? q.question ?? q.text ?? q.q ?? `Question ${idx + 1}`),
        options: fourOpts,
        correctIndex,
        timeLimit,
        ...(exp ? { explanation: String(exp) } : {})
      };
    });

  if (questions.length === 0) return null;

  const finalRounds = Array.isArray(raw.finalRounds)
    ? raw.finalRounds
        .filter((fr: any) => fr && typeof fr === 'object' && Array.isArray(fr.statements))
        .map((fr: any) => {
          const stmts = fr.statements.slice(0, 3).map((s: any) => ({
            text: String(s?.text ?? ''),
            isTrue: Boolean(s?.isTrue)
          }));
          while (stmts.length < 3) stmts.push({ text: '', isTrue: false });
          return {
            prompt: String(fr.prompt || 'Tap ALL statements that are TRUE:'),
            statements: stmts
          };
        })
    : undefined;

  return {
    id: String(raw.id || `quiz-${Date.now()}-${fallbackIndex}`),
    title: String(raw.title || raw.name || `Imported Quiz ${fallbackIndex + 1}`),
    description: raw.description ? String(raw.description) : '',
    questions,
    ...(finalRounds && finalRounds.length > 0 ? { finalRounds } : {})
  };
}

export function loadQuizStore(): QuizStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_QUIZ_STORE;
    const parsed = JSON.parse(raw) as QuizStore;
    if (!parsed.quizzes || !Array.isArray(parsed.quizzes)) return DEFAULT_QUIZ_STORE;
    const cleanQuizzes = parsed.quizzes
      .map((q, idx) => sanitizeQuiz(q, idx))
      .filter((q): q is Quiz => q !== null);
    if (!cleanQuizzes.length) return DEFAULT_QUIZ_STORE;
    return {
      activeQuizId: parsed.activeQuizId || cleanQuizzes[0].id,
      quizzes: cleanQuizzes
    };
  } catch {
    return DEFAULT_QUIZ_STORE;
  }
}

export function saveQuizStore(store: QuizStore): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

export function exportQuizStoreBackup(store: QuizStore = loadQuizStore()): void {
  const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `last-scholar-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function importQuizStoreBackup(
  jsonText: string,
  currentStore: QuizStore = loadQuizStore(),
  fallbackTitle = 'Imported Quiz'
): { nextStore: QuizStore; message: string; primaryId: string } | { error: string } {
  try {
    const raw = JSON.parse(jsonText);
    if (raw && Array.isArray(raw.quizzes) && raw.quizzes.length > 0) {
      const importedQuizzes = raw.quizzes
        .map((q: any, i: number) => sanitizeQuiz(q, i))
        .filter((q: Quiz | null): q is Quiz => q !== null);
      if (importedQuizzes.length === 0) {
        return { error: 'Invalid backup JSON: no valid quizzes found.' };
      }
      const byId = new Map(currentStore.quizzes.map((q) => [q.id, q]));
      for (const q of importedQuizzes) {
        byId.set(q.id, q);
      }
      const merged = Array.from(byId.values());
      const nextActive =
        typeof raw.activeQuizId === 'string' && byId.has(raw.activeQuizId)
          ? raw.activeQuizId
          : currentStore.activeQuizId;
      const nextStore: QuizStore = { activeQuizId: nextActive, quizzes: merged };
      saveQuizStore(nextStore);
      return {
        nextStore,
        primaryId: importedQuizzes[0].id,
        message: `Restored ${importedQuizzes.length} quiz${importedQuizzes.length === 1 ? '' : 'zes'} from backup!`
      };
    }
    const candidate: any = Array.isArray(raw) ? { title: fallbackTitle, questions: raw } : raw;
    const sanitized = sanitizeQuiz(candidate);
    if (!sanitized) {
      return { error: 'Invalid quiz JSON: needs a questions array.' };
    }
    sanitized.id = 'quiz-' + Date.now();
    const nextStore: QuizStore = { ...currentStore, quizzes: [...currentStore.quizzes, sanitized] };
    saveQuizStore(nextStore);
    return {
      nextStore,
      primaryId: sanitized.id,
      message: `Imported "${sanitized.title}"!`
    };
  } catch {
    return { error: 'Could not read JSON file.' };
  }
}
