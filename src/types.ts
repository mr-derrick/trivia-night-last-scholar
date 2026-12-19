export interface Question {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  timeLimit: number;
  explanation?: string;
}

export interface FinalStatement {
  text: string;
  isTrue: boolean;
}

export interface FinalRound {
  prompt: string;
  statements: FinalStatement[];
}

export interface Quiz {
  id: string;
  title: string;
  description?: string;
  questions: Question[];
  finalRounds?: FinalRound[];
}

export interface QuizStore {
  activeQuizId: string | null;
  quizzes: Quiz[];
}

export type GamePhase =
  | 'LOBBY'
  | 'QUESTION'
  | 'QUESTION_REVEAL'
  | 'MINIGAME_INTRO'
  | 'MINIGAME_PLAY'
  | 'MINIGAME_RESULT'
  | 'FINAL_INTRO'
  | 'FINAL_PLAY'
  | 'FINAL_RESULT'
  | 'GAME_OVER';

export type MinigameType = 'poison' | 'math' | 'highlow' | 'wordtrap';

export interface Player {
  id: string;
  name: string;
  avatar: string;
  score: number;
  alive: boolean;
  connected: boolean;
  isBot?: boolean;
  answer: number | null;
  answerTime: number;
  draftAnswer?: number | null;
  draftAnswerTime?: number;
  minigameDone: boolean;
  minigameSurvived: boolean;
  minigameDetail: string;
  finalStep: number;
  finalSelections: number[];
  finalEliminated?: boolean;
  finalLocked?: boolean;
}

export interface MathProblem {
  text: string;
  answer: number;
  options: number[];
}

export interface MinigamePublic {
  type: MinigameType;
  title: string;
  instruction: string;
  publicData: Record<string, any>;
  revealData: Record<string, any> | null;
  playerState?: any;
}

export interface SyncState {
  roomCode: string;
  phase: GamePhase;
  paused: boolean;
  lightsFlickering?: boolean;
  curtainActive?: boolean;
  timer: number;
  maxTimer: number;
  quizTitle: string;
  questionIndex: number;
  totalQuestions: number;
  question: {
    prompt: string;
    options: string[];
    correctIndex: number | null;
    explanation?: string;
  } | null;
  doomedIds: string[];
  minigame: MinigamePublic | null;
  finalRoundIndex: number;
  totalFinalRounds: number;
  exitSteps: number;
  finalDarkCols?: number;
  finalRound: {
    prompt: string;
    statements: { text: string; isTrue: boolean | null }[];
  } | null;
  winnerId: string | null;
  winnerIds?: string[];
  players: Player[];
}
