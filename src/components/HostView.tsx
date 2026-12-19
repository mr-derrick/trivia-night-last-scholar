import React, { useState, useEffect, useRef } from 'react';
import { GamePhase, MathProblem, MinigameType, Player, Quiz, SyncState } from '../types';
import { DEFAULT_FINAL_ROUNDS, loadQuizStore } from '../data/defaultQuizzes';
import { generateQrSvg } from '../utils/qr';
import { sfx } from '../utils/sfx';
import { choreographEntrance } from '../utils/motion';
import { buildWsUrl, getApiBaseUrl, getRelayBaseUrl, setRelayBaseUrl } from '../utils/wsClient';
import { usePwaInstall } from '../utils/pwa';
import { shuffleQuizForGame } from '../utils/shuffleQuiz';
import { AnimatedVoxelChalice, CHALICE_NAMES } from './AnimatedVoxelChalice';
import {
  IconBot,
  IconEdit,
  IconLightbulb,
  IconMusic,
  IconPause,
  IconPlay,
  IconRotateCcw,
  IconSkip,
  IconSliders,
  IconTrophy,
  IconUsers,
  IconVolumeOff,
  IconVolumeOn,
  IconX
} from './Icons';
import { VoxelDicePair, VoxelMathCube, VoxelTrapLock } from './VoxelArt';
import { ClassroomVoxelBg } from './ClassroomVoxelBg';
import { LobbyVoxelBg } from './LobbyVoxelBg';
import { PoisonChaliceVoxelBg } from './PoisonChaliceVoxelBg';
import { MathBlitzVoxelBg } from './MathBlitzVoxelBg';
import { DiceGambleVoxelBg } from './DiceGambleVoxelBg';
import { ForbiddenLetterVoxelBg } from './ForbiddenLetterVoxelBg';
import { FinalEscapeVoxelBg, computeFinalBridgeLayout } from './FinalEscapeVoxelBg';
import { GameOverVoxelBg } from './GameOverVoxelBg';
import { TheaterCurtainOverlay } from './TheaterCurtainOverlay';
import { PlayerAvatar } from './PlayerAvatar';

interface HostViewProps {
  onOpenEditor: () => void;
  onSwitchToPlayer?: () => void;
}

const LETTERS = ['A', 'B', 'C', 'D'];
const AVATARS = Array.from({ length: 25 }, (_, i) => String(i));
const MAX_PLAYERS = 25;
const MINIGAME_TYPES: MinigameType[] = ['poison', 'math', 'highlow', 'wordtrap'];
const FORBIDDEN_LETTERS = ['E', 'A', 'S', 'T', 'R', 'O', 'I', 'N'];

const plural = new Intl.PluralRules('en');
const pluralStudent = (n: number) => `${n} ${plural.select(n) === 'one' ? 'student' : 'students'}`;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function makeMathProblem(): MathProblem {
  const ops = ['+', '-', '×', '÷'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a = Math.floor(Math.random() * 12) + 2;
  let b = Math.floor(Math.random() * 12) + 2;
  let ans = 0;
  if (op === '+') {
    ans = a + b;
  } else if (op === '-') {
    if (a < b) [a, b] = [b, a];
    ans = a - b;
  } else if (op === '×') {
    ans = a * b;
  } else {
    // Clean whole-number division
    ans = Math.floor(Math.random() * 11) + 2;
    b = Math.floor(Math.random() * 11) + 2;
    a = b * ans;
  }
  const choices = new Set([ans]);
  while (choices.size < 4) {
    const offset = Math.floor(Math.random() * 9) - 4;
    if (offset !== 0 && ans + offset >= 0) choices.add(ans + offset);
  }
  return {
    text: `${a} ${op} ${b} = ?`,
    answer: ans,
    options: Array.from(choices).sort(() => Math.random() - 0.5)
  };
}

export const HostView: React.FC<HostViewProps> = ({ onOpenEditor }) => {
  const [roomCode, setRoomCode] = useState(() => generateRoomCode());
  const [peerReady, setPeerReady] = useState(false);
  const [lanBaseUrl, setLanBaseUrl] = useState(() => window.location.origin);
  const [localBaseUrl, setLocalBaseUrl] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => sfx.isSfxMuted());
  const [ambientMuted, setAmbientMuted] = useState(() => sfx.isMusicMuted());
  const [sfxVol, setSfxVol] = useState(() => sfx.getSfxVolume());
  const [musicVol, setMusicVol] = useState(() => sfx.getMusicVolume());
  const [relayInput, setRelayInput] = useState(() => getRelayBaseUrl());
  const [relayTick, setRelayTick] = useState(0);
  const [gameOverRevealCount, setGameOverRevealCount] = useState(0);
  const [championRevealed, setChampionRevealed] = useState(false);
  const [confirmLobbyMode, setConfirmLobbyMode] = useState<'same_room' | 'new_room' | null>(null);
  const pausedBeforeConfirmRef = useRef(false);
  const autoPausedByBlurRef = useRef(false);

  const openConfirmLobby = (mode: 'same_room' | 'new_room') => {
    pausedBeforeConfirmRef.current = engineRef.current.paused;
    if (!engineRef.current.paused) {
      engineRef.current.paused = true;
      broadcast();
    }
    setConfirmLobbyMode(mode);
  };

  const cancelConfirmLobby = () => {
    setConfirmLobbyMode(null);
    engineRef.current.paused = pausedBeforeConfirmRef.current;
    broadcast();
  };

  const proceedConfirmLobby = () => {
    const mode = confirmLobbyMode;
    setConfirmLobbyMode(null);
    if (mode === 'new_room') resetToNewLobby();
    else resetToLobby();
  };
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [kickOpen, setKickOpen] = useState(false);
  const { canInstall, triggerInstall } = usePwaInstall();
  const [syncState, setSyncState] = useState<SyncState>(() => {
    const store = loadQuizStore();
    const active = store.quizzes.find((q) => q.id === store.activeQuizId) || store.quizzes[0];
    return {
      roomCode,
      phase: 'LOBBY',
      paused: false,
      timer: 0,
      maxTimer: 0,
      quizTitle: active?.title || 'Trivia Night: Last Scholar',
      questionIndex: -1,
      totalQuestions: active?.questions.length || 0,
      question: null,
      doomedIds: [],
      minigame: null,
      finalRoundIndex: -1,
      totalFinalRounds: DEFAULT_FINAL_ROUNDS.length,
      exitSteps: 10,
      finalRound: null,
      winnerId: null,
      players: []
    };
  });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastPhaseRef = useRef<GamePhase>('LOBBY');

  // Mutable engine ref so WebRTC callbacks & timers always see fresh state
  const engineRef = useRef<{
    roomCode: string;
    phase: GamePhase;
    paused: boolean;
    lightsFlickering: boolean;
    curtainActive: boolean;
    timer: number;
    maxTimer: number;
    timerId: number | null;
    quiz: Quiz | null;
    questionIndex: number;
    doomedIds: string[];
    minigameIndex: number;
    mg: {
      type: MinigameType;
      title: string;
      instruction: string;
      publicData: Record<string, any>;
      revealData: Record<string, any>;
      secret: Record<string, any>;
      playerData: Record<string, any>;
    } | null;
    finalRoundIndex: number;
    finalRoundsPlayed: number;
    exitSteps: number;
    finalDarkCols: number;
    winnerId: string | null;
    winnerIds: string[];
    players: Map<string, Player>;
    ws: WebSocket | null;
    connIds: Map<string, string>;
    connToPlayer: Map<string, string>;
  }>({
    roomCode,
    phase: 'LOBBY',
    paused: false,
    lightsFlickering: false,
    curtainActive: false,
    timer: 0,
    maxTimer: 0,
    timerId: null,
    quiz: null,
    questionIndex: -1,
    doomedIds: [],
    minigameIndex: 0,
    mg: null,
    finalRoundIndex: -1,
    finalRoundsPlayed: 0,
    exitSteps: 16,
    finalDarkCols: 0,
    winnerId: null,
    winnerIds: [],
    players: new Map(),
    ws: null,
    connIds: new Map(),
    connToPlayer: new Map()
  });

  const buildPublicState = (): SyncState => {
    const e = engineRef.current;
    const q = e.quiz?.questions[e.questionIndex] || null;
    const finalRounds = e.quiz?.finalRounds?.length ? e.quiz.finalRounds : DEFAULT_FINAL_ROUNDS;
    const fr = finalRounds[e.finalRoundIndex] || null;

    return {
      roomCode: e.roomCode,
      phase: e.phase,
      paused: e.paused,
      lightsFlickering: e.lightsFlickering,
      curtainActive: e.curtainActive,
      timer: e.timer,
      maxTimer: e.maxTimer,
      quizTitle: e.quiz?.title || loadQuizStore().quizzes[0]?.title || 'Trivia Night: Last Scholar',
      questionIndex: e.questionIndex,
      totalQuestions: e.quiz?.questions.length || 0,
      question: q
        ? {
            prompt: q.prompt,
            options: q.options,
            correctIndex: e.phase === 'QUESTION_REVEAL' ? q.correctIndex : null,
            explanation: e.phase === 'QUESTION_REVEAL' ? q.explanation : undefined
          }
        : null,
      doomedIds: [...e.doomedIds],
      minigame: e.mg
        ? {
            type: e.mg.type,
            title: e.mg.title,
            instruction: e.mg.instruction,
            publicData: e.mg.publicData,
            revealData: e.phase === 'MINIGAME_RESULT' ? e.mg.revealData : null,
            playerState: e.mg.playerData
          }
        : null,
      finalRoundIndex: e.finalRoundIndex,
      totalFinalRounds: finalRounds.length,
      exitSteps: e.exitSteps,
      finalDarkCols: e.finalDarkCols,
      finalRound: fr
        ? {
            prompt: fr.prompt,
            statements: fr.statements.map((s) => ({
              text: s.text,
              isTrue: e.phase === 'FINAL_RESULT' ? s.isTrue : null
            }))
          }
        : null,
      winnerId: e.winnerId,
      winnerIds: [...e.winnerIds],
      players: Array.from(e.players.values())
    };
  };

  const sendToConn = (connId: string, payload: Record<string, any>) => {
    const ws = engineRef.current.ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ targetConnId: connId, payload }));
    }
  };

  const broadcast = () => {
    const state = buildPublicState();
    setSyncState(state);
    const ws = engineRef.current.ws;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ broadcast: true, payload: { type: 'state', state } }));
    }
  };

  const startTimer = (seconds: number, onExpire: () => void, delaySeconds = 0, curtainSeconds = 0) => {
    const e = engineRef.current;
    if (e.timerId) window.clearInterval(e.timerId);
    let curtainLeft = curtainSeconds;
    let holdLeft = delaySeconds;
    e.curtainActive = curtainLeft > 0;
    e.lightsFlickering = curtainLeft === 0 && delaySeconds > 0;
    e.timer = seconds;
    e.maxTimer = seconds;
    if (curtainLeft === 0 && delaySeconds === 0 && (e.phase === 'MINIGAME_PLAY' || e.phase === 'FINAL_PLAY')) {
      sfx.towerBell('start');
    }
    broadcast();
    e.timerId = window.setInterval(() => {
      if (e.paused) return;
      if (curtainLeft > 0) {
        curtainLeft -= 1;
        if (curtainLeft === 0) {
          e.curtainActive = false;
          if (holdLeft > 0) {
            e.lightsFlickering = true;
          }
          broadcast();
        }
        return;
      }
      if (holdLeft > 0) {
        holdLeft -= 1;
        if (holdLeft === 0) {
          e.lightsFlickering = false;
          if (e.phase === 'QUESTION') {
            sfx.towerBell('start');
          }
          broadcast();
        }
        return;
      }
      e.timer -= 1;
      if (e.timer <= 5 && e.timer > 0) {
        sfx.tick();
        if (e.phase === 'QUESTION' || e.phase === 'MINIGAME_PLAY' || e.phase === 'FINAL_PLAY') {
          sfx.heartbeat();
        }
      }
      if (e.timer <= 0) {
        if (e.timerId) window.clearInterval(e.timerId);
        e.timer = 0;
        if (e.phase === 'FINAL_PLAY') {
          sfx.towerBell('end');
        }
        onExpire();
      } else {
        broadcast();
      }
    }, 1000);
  };

  const startGame = () => {
    sfx.stopLobbyBgm();
    const store = loadQuizStore();
    const active = store.quizzes.find((q) => q.id === store.activeQuizId) || store.quizzes[0];
    if (!active || !active.questions.length) return;
    const e = engineRef.current;
    e.quiz = shuffleQuizForGame(active, DEFAULT_FINAL_ROUNDS);
    e.questionIndex = -1;
    e.minigameIndex = 0;
    e.doomedIds = [];
    e.mg = null;
    e.finalRoundIndex = -1;
    e.finalDarkCols = 0;
    e.winnerId = null;
    e.winnerIds = [];
    for (const p of e.players.values()) {
      p.score = 0;
      p.alive = true;
      p.answer = null;
      p.minigameDone = false;
      p.finalStep = 0;
      p.finalSelections = [];
      p.finalEliminated = false;
      p.finalLocked = false;
    }
    nextQuestion(true);
  };

  const nextQuestion = (withCurtain = false) => {
    const e = engineRef.current;
    e.questionIndex += 1;
    if (!e.quiz || e.questionIndex >= e.quiz.questions.length) {
      startFinalIntro();
      return;
    }
    const q = e.quiz.questions[e.questionIndex];
    for (const p of e.players.values()) {
      p.answer = null;
      p.answerTime = 0;
      p.draftAnswer = null;
      p.draftAnswerTime = 0;
    }
    e.doomedIds = [];
    e.phase = 'QUESTION';
    sfx.stopQuestionBgm(true);
    sfx.questionReveal();
    startTimer(20, revealQuestion, 7, withCurtain ? 3 : 0);
  };

  const revealQuestion = () => {
    const e = engineRef.current;
    if (e.timerId) window.clearInterval(e.timerId);
    e.lightsFlickering = false;
    const q = e.quiz?.questions[e.questionIndex];
    if (!q) return;

    const doomed: string[] = [];
    for (const p of e.players.values()) {
      if (!p.connected && !p.alive) continue;
      if (p.answer === null && p.draftAnswer !== null && p.draftAnswer !== undefined) {
        p.answer = p.draftAnswer;
        p.answerTime = p.draftAnswerTime || 0;
      }
      const isCorrect = p.answer === q.correctIndex;
      if (isCorrect) {
        const speedBonus = Math.max(0, Math.round((p.answerTime / 20) * 500));
        p.score += p.alive ? 1000 + speedBonus : 500;
      } else if (p.alive && p.connected) {
        doomed.push(p.id);
      }
    }

    e.doomedIds = doomed;
    e.phase = 'QUESTION_REVEAL';
    sfx.towerBell('end');
    doomed.length > 0 ? sfx.wrong() : sfx.correct();
    const revealDuration = q.explanation?.trim() ? 8 : 5;
    startTimer(revealDuration, () => {
      if (e.doomedIds.length > 0) startMinigameIntro();
      else nextQuestion();
    });
  };

  const startMinigameIntro = () => {
    const e = engineRef.current;
    e.doomedIds = e.doomedIds.filter((id) => {
      const p = e.players.get(id);
      return !!p && p.alive && p.connected;
    });
    if (e.doomedIds.length === 0) {
      nextQuestion(false);
      return;
    }
    const prevType = e.mg?.type;
    const pool = prevType && MINIGAME_TYPES.length > 1
      ? MINIGAME_TYPES.filter((t) => t !== prevType)
      : MINIGAME_TYPES;
    const type = pool[Math.floor(Math.random() * pool.length)];
    e.minigameIndex += 1;

    for (const p of e.players.values()) {
      p.minigameDone = false;
      p.minigameSurvived = !e.doomedIds.includes(p.id);
      p.minigameDetail = '';
    }

    if (type === 'poison') {
      const poisonedCup = Math.floor(Math.random() * 3);
      e.mg = {
        type: 'poison',
        title: 'Poison Chalice',
        instruction: 'One of the 3 chalices is poisoned! Pick a safe cup on your phone to survive.',
        publicData: { cups: 3 },
        revealData: { poisonedCup },
        secret: { poisonedCup },
        playerData: {}
      };
    } else if (type === 'math') {
      const playerData: Record<string, any> = {};
      for (const id of e.doomedIds) {
        playerData[id] = { solved: 0, frozenUntil: 0, problem: makeMathProblem() };
      }
      e.mg = {
        type: 'math',
        title: 'Quick Math Blitz',
        instruction: 'Solve as many math problems (+, −, ×, ÷) as you can in 20s! Highest score survives!',
        publicData: {},
        revealData: {},
        secret: {},
        playerData
      };
    } else if (type === 'highlow') {
      const targetRoll = Math.floor(Math.random() * 7) + 4;
      e.mg = {
        type: 'highlow',
        title: 'High-Low Dice Gamble',
        instruction: `The Host rolled ${targetRoll} (out of 2–12). Pick HIGHER or LOWER and roll your dice!`,
        publicData: { targetRoll },
        revealData: { targetRoll },
        secret: { targetRoll },
        playerData: {}
      };
    } else {
      const pool = [...FORBIDDEN_LETTERS];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const forbiddenCount = Math.random() < 0.5 ? 2 : 3;
      const forbidden = pool.slice(0, forbiddenCount);
      const targetLength = [4, 5, 6][Math.floor(Math.random() * 3)];
      e.mg = {
        type: 'wordtrap',
        title: 'The Forbidden Letters',
        instruction: `Type an exact ${targetLength}-letter word WITHOUT using: ${forbidden.join(', ')}. Last player or time-out loses!`,
        publicData: { forbidden, targetLength },
        revealData: { forbidden, targetLength },
        secret: { forbidden, targetLength, submitOrder: [] as string[] },
        playerData: {}
      };
    }

    e.phase = 'MINIGAME_INTRO';
    sfx.stopMinigameBgm(true);
    sfx.killingFloor();
    startTimer(3, startMinigamePlay, 7, 3);
  };

  const startMinigamePlay = () => {
    const e = engineRef.current;
    e.phase = 'MINIGAME_PLAY';
    const dur = e.mg?.type === 'math' ? 20 : e.mg?.type === 'wordtrap' ? 18 : 14;
    startTimer(dur, finishMinigame);
  };

  const finishMinigame = () => {
    const e = engineRef.current;
    if (e.timerId) window.clearInterval(e.timerId);
    sfx.towerBell('end');
    if (e.mg?.type === 'math') {
      const maxSolved = Math.max(0, ...e.doomedIds.map((id) => e.mg!.playerData[id]?.solved || 0));
      for (const id of e.doomedIds) {
        const p = e.players.get(id);
        if (!p) continue;
        const solved = e.mg.playerData[id]?.solved || 0;
        const survived = e.doomedIds.length === 1 ? solved >= 3 : maxSolved > 0 && solved === maxSolved;
        p.minigameDone = true;
        p.minigameSurvived = survived;
        p.minigameDetail = `${solved} correct`;
      }
    }
    if (e.mg?.type === 'wordtrap' && e.doomedIds.length >= 2) {
      const order: string[] = e.mg.secret.submitOrder || [];
      if (order.length >= 2) {
        const lastId = order[order.length - 1];
        const lastPlayer = e.players.get(lastId);
        if (lastPlayer && lastPlayer.minigameDone) {
          lastPlayer.minigameSurvived = false;
          lastPlayer.minigameDetail = `${lastPlayer.minigameDetail} — Last!`;
        }
      }
    }
    for (const id of e.doomedIds) {
      const p = e.players.get(id);
      if (!p) continue;
      if (!p.minigameDone) {
        p.minigameSurvived = false;
        p.minigameDetail = 'Ran out of time';
      }
      if (p.minigameSurvived) {
        p.score += 300;
      }
    }

    // Ghost consequence: after every minigame, the alive player(s) with the lowest total game score become Ghosts
    let anyKilled = false;
    const alivePlayers = Array.from(e.players.values()).filter((p) => p.alive && p.connected);
    if (alivePlayers.length >= 2) {
      const minTotal = Math.min(...alivePlayers.map((p) => p.score));
      const allTiedPositive = minTotal > 0 && alivePlayers.every((p) => p.score === minTotal);
      for (const p of alivePlayers) {
        const becomesGhost = !allTiedPositive && p.score === minTotal;
        if (becomesGhost) {
          anyKilled = true;
          p.alive = false;
          p.minigameSurvived = false;
          p.minigameDetail = p.minigameDetail ? `${p.minigameDetail} · Lowest score` : 'Lowest total score';
        } else {
          p.minigameSurvived = true;
        }
      }
    } else if (alivePlayers.length === 1) {
      const sole = alivePlayers[0];
      if (e.doomedIds.includes(sole.id) && !sole.minigameSurvived) {
        anyKilled = true;
        sole.alive = false;
      }
    }
    e.phase = 'MINIGAME_RESULT';
    if (anyKilled) {
      sfx.minigameKill();
    }
    startTimer(6, () => {
      const livingCount = Array.from(e.players.values()).filter((p) => p.alive && p.connected).length;
      if (!e.quiz || e.questionIndex >= e.quiz.questions.length - 1 || (e.players.size > 1 && livingCount <= 1)) {
        startFinalIntro();
      } else {
        nextQuestion(true);
      }
    });
  };

  const startFinalIntro = () => {
    const e = engineRef.current;
    if (e.timerId) window.clearInterval(e.timerId);
    const layout = computeFinalBridgeLayout(e.players.size);
    e.finalRoundIndex = -1;
    e.finalRoundsPlayed = 0;
    e.exitSteps = layout.cols;
    e.finalDarkCols = 0;
    e.winnerId = null;
    e.winnerIds = [];
    for (const p of e.players.values()) {
      if (p.alive) {
        p.finalStep = 4;
      } else if (p.score >= 10000) {
        p.finalStep = 3;
      } else if (p.score >= 6000) {
        p.finalStep = 2;
      } else if (p.score >= 3000) {
        p.finalStep = 1;
      } else {
        p.finalStep = 0;
      }
      p.finalSelections = [];
      p.finalEliminated = false;
      p.finalLocked = false;
    }
    e.phase = 'FINAL_INTRO';
    startTimer(6, nextFinalRound, 0, 3);
  };

  const nextFinalRound = () => {
    const e = engineRef.current;
    const finalRounds = e.quiz?.finalRounds?.length ? e.quiz.finalRounds : DEFAULT_FINAL_ROUNDS;
    e.finalRoundIndex = (e.finalRoundIndex + 1) % finalRounds.length;
    e.finalRoundsPlayed += 1;
    for (const p of e.players.values()) {
      p.finalSelections = [];
      p.finalLocked = false;
    }
    e.phase = 'FINAL_PLAY';
    startTimer(14, resolveFinalRound);
  };

  const resolveFinalRound = () => {
    const e = engineRef.current;
    if (e.timerId) window.clearInterval(e.timerId);
    const finalRounds = e.quiz?.finalRounds?.length ? e.quiz.finalRounds : DEFAULT_FINAL_ROUNDS;
    const fr = finalRounds[e.finalRoundIndex];
    if (!fr) return;

    let anyMoved = false;
    for (const p of e.players.values()) {
      if (p.finalEliminated || p.finalStep >= e.exitSteps) continue;
      let stepsEarned = 0;
      fr.statements.forEach((stmt, idx) => {
        const picked = p.finalSelections.includes(idx);
        if ((picked && stmt.isTrue) || (!picked && !stmt.isTrue)) {
          stepsEarned += 1;
        }
      });
      const prevStep = p.finalStep;
      p.finalStep = Math.max(0, Math.min(e.exitSteps, p.finalStep + stepsEarned));
      if (p.finalStep > prevStep) anyMoved = true;
      p.score += stepsEarned * 250;
    }

    const completedRounds = e.finalRoundsPlayed;
    const darknessAdvanced = completedRounds >= 2;
    const resultDuration = darknessAdvanced ? 7 : 5;

    const triggerDarknessWave = () => {
      const eng = engineRef.current;
      if (eng.phase !== 'FINAL_RESULT') return;
      const prevDarkCols = eng.finalDarkCols;
      if (completedRounds === 2) {
        eng.finalDarkCols = 4;
      } else if (completedRounds > 2) {
        eng.finalDarkCols = Math.min(eng.exitSteps, eng.finalDarkCols + 2);
      }
      if (eng.finalDarkCols > prevDarkCols) {
        sfx.startFinalDarkFlicker();
      }
      let anyEliminated = false;
      if (eng.finalDarkCols > 0) {
        for (const p of eng.players.values()) {
          if (!p.finalEliminated && p.finalStep < eng.exitSteps && p.finalStep < eng.finalDarkCols) {
            p.finalEliminated = true;
            anyEliminated = true;
          }
        }
      }
      if (anyEliminated) {
        let killWaitMs = 0;
        const killInterval = window.setInterval(() => {
          const curr = engineRef.current;
          if (curr.phase !== 'FINAL_RESULT') {
            window.clearInterval(killInterval);
            return;
          }
          if (curr.paused) return;
          killWaitMs += 50;
          if (killWaitMs >= 3000) {
            window.clearInterval(killInterval);
            sfx.minigameKill();
          }
        }, 50);
      }
      broadcast();
    };

    const pickTopScorer = () => {
      const sortedByScore = Array.from(e.players.values()).sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (b.finalStep !== a.finalStep) return b.finalStep - a.finalStep;
        return (b.alive ? 1 : 0) - (a.alive ? 1 : 0);
      });
      return sortedByScore[0] || null;
    };

    e.phase = 'FINAL_RESULT';
    if (anyMoved) {
      sfx.finalMove();
    } else {
      sfx.finalStep();
    }

    if (darknessAdvanced) {
      let waitMs = 0;
      const waveInterval = window.setInterval(() => {
        const eng = engineRef.current;
        if (eng.phase !== 'FINAL_RESULT') {
          window.clearInterval(waveInterval);
          return;
        }
        if (eng.paused) return;
        waitMs += 50;
        if (waitMs >= 1800) {
          window.clearInterval(waveInterval);
          triggerDarknessWave();
        }
      }, 50);
    }

    startTimer(resultDuration, () => {
      const eng = engineRef.current;
      const stillOnBridge = Array.from(eng.players.values()).some(
        (p) => !p.finalEliminated && p.finalStep < eng.exitSteps
      );
      const allTilesDark = eng.finalDarkCols >= eng.exitSteps;
      if (!stillOnBridge || allTilesDark) {
        const champ = pickTopScorer();
        eng.winnerIds = champ ? [champ.id] : [];
        eng.winnerId = champ?.id || null;
        eng.phase = 'GAME_OVER';
        sfx.victory();
        broadcast();
      } else {
        nextFinalRound();
      }
    });
  };

  const declareWinner = () => {
    const e = engineRef.current;
    if (e.timerId) window.clearInterval(e.timerId);
    const sortedByScore = Array.from(e.players.values()).sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.finalStep !== a.finalStep) return b.finalStep - a.finalStep;
      return (b.alive ? 1 : 0) - (a.alive ? 1 : 0);
    });
    const champ = sortedByScore[0] || null;
    e.winnerIds = champ ? [champ.id] : [];
    e.winnerId = champ?.id || null;
    e.phase = 'GAME_OVER';
    sfx.victory();
    broadcast();
  };

  const resetToLobby = () => {
    const e = engineRef.current;
    if (e.timerId) window.clearInterval(e.timerId);
    e.phase = 'LOBBY';
    e.paused = false;
    e.lightsFlickering = false;
    e.curtainActive = false;
    e.timer = 0;
    e.questionIndex = -1;
    e.doomedIds = [];
    e.mg = null;
    e.finalRoundIndex = -1;
    e.winnerId = null;
    e.winnerIds = [];
    for (const p of e.players.values()) {
      p.score = 0;
      p.alive = true;
      p.answer = null;
      p.minigameDone = false;
      p.finalStep = 0;
      p.finalSelections = [];
      p.finalEliminated = false;
      p.finalLocked = false;
    }
    broadcast();
  };

  const resetToNewLobby = () => {
    const e = engineRef.current;
    if (e.timerId) window.clearInterval(e.timerId);
    const newCode = generateRoomCode();
    e.roomCode = newCode;
    e.phase = 'LOBBY';
    e.paused = false;
    e.lightsFlickering = false;
    e.curtainActive = false;
    e.timer = 0;
    e.questionIndex = -1;
    e.doomedIds = [];
    e.mg = null;
    e.finalRoundIndex = -1;
    e.finalDarkCols = 0;
    e.winnerId = null;
    e.winnerIds = [];
    e.players.clear();
    e.connIds.clear();
    e.connToPlayer.clear();
    setRoomCode(newCode);
    broadcast();
  };

  const skipPhase = () => {
    const e = engineRef.current;
    if (e.phase === 'QUESTION') revealQuestion();
    else if (e.phase === 'QUESTION_REVEAL') {
      if (e.doomedIds.length > 0) startMinigameIntro();
      else nextQuestion();
    } else if (e.phase === 'MINIGAME_INTRO') startMinigamePlay();
    else if (e.phase === 'MINIGAME_PLAY') finishMinigame();
    else if (e.phase === 'MINIGAME_RESULT') {
      const livingCount = Array.from(e.players.values()).filter((p) => p.alive && p.connected).length;
      if (!e.quiz || e.questionIndex >= e.quiz.questions.length - 1 || (e.players.size > 1 && livingCount <= 1)) {
        startFinalIntro();
      } else nextQuestion(true);
    } else if (e.phase === 'FINAL_INTRO') nextFinalRound();
    else if (e.phase === 'FINAL_PLAY') resolveFinalRound();
    else if (e.phase === 'FINAL_RESULT') {
      if (e.winnerId) {
        e.phase = 'GAME_OVER';
        sfx.victory();
        broadcast();
      } else nextFinalRound();
    }
  };

  const kickPlayer = (id: string) => {
    const e = engineRef.current;
    e.players.delete(id);
    const connId = e.connIds.get(id);
    if (connId) {
      sendToConn(connId, { type: 'kicked', message: 'You were removed from the game by the teacher.' });
      e.connToPlayer.delete(connId);
    }
    e.connIds.delete(id);
    broadcast();
  };

  useEffect(() => {
    const apiBase = getApiBaseUrl();
    fetch(`${apiBase}/api/network-info`)
      .then((res) => (res.ok ? res.json() : null))
      .then((info) => {
        if (info?.url && !info.url.includes('localhost')) {
          setLanBaseUrl(info.url);
        } else if (apiBase) {
          setLanBaseUrl(apiBase);
        }
        if (info?.localUrl) {
          setLocalBaseUrl(info.localUrl);
        }
      })
      .catch(() => {
        if (apiBase) setLanBaseUrl(apiBase);
      });
  }, []);

  useEffect(() => {
    let disposed = false;
    let reconnectTimer: number | null = null;

    const connectHost = () => {
      if (disposed) return;
      const ws = new WebSocket(buildWsUrl('host', roomCode));
      engineRef.current.ws = ws;

      ws.onopen = () => {
        setPeerReady(true);
      };

      ws.onmessage = (event) => {
        let envelope: any;
        try {
          envelope = JSON.parse(event.data);
        } catch {
          return;
        }
        const e = engineRef.current;

        if (envelope.type === 'player_disconnected') {
          const pid = e.connToPlayer.get(envelope.connId);
          if (pid) {
            const p = e.players.get(pid);
            if (p && !p.isBot) {
              p.connected = false;
              broadcast();
            }
          }
          return;
        }

        if (envelope.type !== 'player_message') return;
        const connId = String(envelope.connId || '');
        const msg = envelope.payload || {};

        if (msg.type === 'join_player') {
          const code = String(msg.roomCode || '').trim().toUpperCase();
          if (code !== e.roomCode) {
            sendToConn(connId, { type: 'join_error', message: 'Wrong room code.' });
            return;
          }
          const cleanName = String(msg.name || '').trim().slice(0, 12);
          if (!cleanName) {
            sendToConn(connId, { type: 'join_error', message: 'Please enter your name.' });
            return;
          }

          let player = msg.playerId ? e.players.get(msg.playerId) : undefined;
          if (!player) {
            if (e.players.size >= MAX_PLAYERS) {
              sendToConn(connId, {
                type: 'join_error',
                message: `Room is full (${MAX_PLAYERS}/${MAX_PLAYERS}). Ask your teacher to start or open a new room.`
              });
              return;
            }
            const usedAvatars = new Set(Array.from(e.players.values()).map((p) => p.avatar));
            const freeAvatar = AVATARS.find((av) => !usedAvatars.has(av)) || AVATARS[e.players.size % AVATARS.length];
            const id = 'p-' + Math.random().toString(36).slice(2, 10);
            player = {
              id,
              name: cleanName,
              avatar: freeAvatar,
              score: 0,
              alive: e.phase === 'LOBBY',
              connected: true,
              answer: null,
              answerTime: 0,
              minigameDone: false,
              minigameSurvived: true,
              minigameDetail: '',
              finalStep: 0,
              finalSelections: []
            };
            e.players.set(id, player);
            if (e.phase === 'LOBBY') sfx.join();
          } else {
            player.name = cleanName;
            player.connected = true;
          }

          const prevConnId = e.connIds.get(player.id);
          if (prevConnId && prevConnId !== connId) {
            e.connToPlayer.delete(prevConnId);
          }
          e.connIds.set(player.id, connId);
          e.connToPlayer.set(connId, player.id);

          sendToConn(connId, { type: 'joined', playerId: player.id });
          broadcast();
          return;
        }

        const boundPlayerId = e.connToPlayer.get(connId);
        if (!boundPlayerId) return;
        const player = e.players.get(boundPlayerId);
        if (!player || e.paused) return;

        if (msg.type === 'player:answer_draft' && e.phase === 'QUESTION' && !e.lightsFlickering && !e.curtainActive) {
          if (player.answer !== null) return;
          const idx = Number(msg.index);
          if (idx >= 0 && idx <= 3) {
            player.draftAnswer = idx;
            player.draftAnswerTime = e.timer;
          }
        } else if (msg.type === 'player:answer' && e.phase === 'QUESTION' && !e.lightsFlickering && !e.curtainActive) {
          if (player.answer !== null) return;
          const idx = Number(msg.index);
          if (idx >= 0 && idx <= 3) {
            player.answer = idx;
            player.answerTime = e.timer;
            broadcast();
            const active = Array.from(e.players.values()).filter((p) => p.connected);
            if (active.length > 0 && active.every((p) => p.answer !== null)) {
              window.setTimeout(() => {
                if (engineRef.current.phase === 'QUESTION') revealQuestion();
              }, 600);
            }
          }
        } else if (msg.type === 'player:minigame_action' && e.phase === 'MINIGAME_PLAY') {
          if (!player.alive || !e.doomedIds.includes(player.id) || player.minigameDone || !e.mg) return;
          const mg = e.mg;

            if (mg.type === 'poison') {
              const cup = Number(msg.cup);
              if (cup >= 0 && cup <= 2) {
                player.minigameDone = true;
                player.minigameSurvived = cup !== mg.secret.poisonedCup;
                sfx.chaliceClink();
                player.minigameDetail = player.minigameSurvived
                  ? `Drank ${CHALICE_NAMES[cup]} (Safe!)`
                  : `Drank ${CHALICE_NAMES[cup]} (POISON!)`;
              }
            } else if (mg.type === 'math') {
              const pd = mg.playerData[player.id];
              if (pd) {
                if (pd.frozenUntil && Date.now() < pd.frozenUntil) {
                  return;
                }
                if (Number(msg.answer) === pd.problem.answer) {
                  pd.solved += 1;
                  sfx.mathHit(pd.solved);
                  pd.problem = makeMathProblem();
                } else {
                  sfx.mathMiss();
                  pd.frozenUntil = Date.now() + 1000;
                  broadcast();
                  window.setTimeout(() => {
                    const eng = engineRef.current;
                    if (eng.phase === 'MINIGAME_PLAY' && eng.mg?.type === 'math' && eng.mg.playerData[player.id]) {
                      eng.mg.playerData[player.id].frozenUntil = 0;
                      eng.mg.playerData[player.id].problem = makeMathProblem();
                      broadcast();
                    }
                  }, 1000);
                  return;
                }
              }
            } else if (mg.type === 'highlow') {
              const choice = msg.choice === 'high' ? 'high' : 'low';
              const roll = Math.floor(Math.random() * 6) + 1 + (Math.floor(Math.random() * 6) + 1);
              const won = choice === 'high' ? roll > mg.secret.targetRoll : roll < mg.secret.targetRoll;
              sfx.diceRoll();
              player.minigameDone = true;
              player.minigameSurvived = won;
              player.minigameDetail = `Rolled ${roll} (${won ? 'Survived!' : 'Failed!'})`;
            } else if (mg.type === 'wordtrap') {
              const word = String(msg.word || '').trim().toUpperCase();
              const targetLen: number = mg.secret.targetLength || 4;
              const forbiddenList: string[] = Array.isArray(mg.secret.forbidden)
                ? mg.secret.forbidden
                : [mg.secret.forbidden];
              if (!new RegExp(`^[A-Z]{${targetLen}}$`).test(word)) {
                sendToConn(connId, {
                  type: 'minigame_error',
                  message: `Word must be exact ${targetLen} letters (A-Z only).`
                });
                return;
              }
              const usedForbidden = forbiddenList.filter((ch) => word.includes(ch));
              if (usedForbidden.length > 0) {
                sfx.wordLock(false);
                sendToConn(connId, {
                  type: 'minigame_error',
                  message: `Cannot use forbidden letter(s): ${usedForbidden.join(', ')}!`
                });
                return;
              }
              sfx.wordLock(true);
              mg.secret.submitOrder = mg.secret.submitOrder || [];
              mg.secret.submitOrder.push(player.id);
              player.minigameDone = true;
              player.minigameSurvived = true;
              player.minigameDetail = `"${word}" (#${mg.secret.submitOrder.length})`;
            }

          broadcast();
          const allDone = e.doomedIds.every((id) => {
            const dp = e.players.get(id);
            return !dp || !dp.connected || dp.minigameDone;
          });
          if (allDone) {
            window.setTimeout(() => {
              if (engineRef.current.phase === 'MINIGAME_PLAY') finishMinigame();
            }, 700);
          }
        } else if (msg.type === 'player:final_draft' && e.phase === 'FINAL_PLAY') {
          if (player.finalEliminated || player.finalLocked || player.finalStep >= e.exitSteps) return;
          const raw = Array.isArray(msg.indices) ? msg.indices : [];
          player.finalSelections = Array.from(
            new Set(raw.map(Number).filter((idx: number) => Number.isInteger(idx) && idx >= 0 && idx <= 2))
          ).slice(0, 2) as number[];
        } else if (msg.type === 'player:final_submit' && e.phase === 'FINAL_PLAY') {
          if (player.finalEliminated || player.finalLocked || player.finalStep >= e.exitSteps) return;
          const raw = Array.isArray(msg.indices) ? msg.indices : [];
          const clean = Array.from(
            new Set(raw.map(Number).filter((idx: number) => Number.isInteger(idx) && idx >= 0 && idx <= 2))
          ).slice(0, 2) as number[];
          if (clean.length === 0) return;
          player.finalSelections = clean;
          player.finalLocked = true;
          broadcast();
          const activeRacers = Array.from(e.players.values()).filter(
            (p) => p.connected && !p.finalEliminated && p.finalStep < e.exitSteps
          );
          if (activeRacers.length > 0 && activeRacers.every((p) => p.finalLocked)) {
            window.setTimeout(() => {
              if (engineRef.current.phase === 'FINAL_PLAY') resolveFinalRound();
            }, 600);
          }
        } else if (msg.type === 'player:final_toggle' && e.phase === 'FINAL_PLAY') {
          if (player.finalEliminated || player.finalLocked || player.finalStep >= e.exitSteps) return;
          const idx = Number(msg.index);
          if (idx >= 0 && idx <= 2) {
            const pos = player.finalSelections.indexOf(idx);
            if (pos === -1 && player.finalSelections.length < 2) player.finalSelections.push(idx);
            else if (pos !== -1) player.finalSelections.splice(pos, 1);
            sendToConn(connId, { type: 'state', state: buildPublicState() });
          }
        }
      };

      ws.onclose = () => {
        setPeerReady(false);
        if (!disposed) {
          reconnectTimer = window.setTimeout(connectHost, 1500);
        }
      };
    };

    connectHost();

    return () => {
      disposed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (engineRef.current.timerId) window.clearInterval(engineRef.current.timerId);
      engineRef.current.ws?.close();
    };
  }, [roomCode, relayTick]);

  const addBots = (count = 5) => {
    const e = engineRef.current;
    if (e.phase !== 'LOBBY') return;
    const remaining = Math.max(0, MAX_PLAYERS - e.players.size);
    const toAdd = Math.min(count, remaining);
    if (toAdd <= 0) return;
    const botNames = ['Alex Bot', 'Maya Bot', 'Leo Bot', 'Zoe Bot', 'Sam Bot', 'Aria Bot', 'Noah Bot', 'Kai Bot', 'Mia Bot', 'Eli Bot'];
    const existingBots = Array.from(e.players.values()).filter((p) => p.isBot).length;
    const usedAvatars = new Set(Array.from(e.players.values()).map((p) => p.avatar));
    for (let i = 0; i < toAdd; i++) {
      const idx = existingBots + i;
      const id = `bot-${Date.now()}-${idx}`;
      const freeAvatar = AVATARS.find((av) => !usedAvatars.has(av)) || AVATARS[(e.players.size + i) % AVATARS.length];
      usedAvatars.add(freeAvatar);
      e.players.set(id, {
        id,
        name: botNames[idx % botNames.length] + (idx >= botNames.length ? ` ${Math.floor(idx / botNames.length) + 1}` : ''),
        avatar: freeAvatar,
        score: 0,
        alive: true,
        connected: true,
        isBot: true,
        answer: null,
        answerTime: 0,
        minigameDone: false,
        minigameSurvived: true,
        minigameDetail: '',
        finalStep: 0,
        finalSelections: []
      });
    }
    sfx.join();
    broadcast();
  };

  const clearBots = () => {
    const e = engineRef.current;
    for (const [id, p] of e.players.entries()) {
      if (p.isBot) e.players.delete(id);
    }
    broadcast();
  };

  // AI Practice Bots auto-play
  useEffect(() => {
    const timers: number[] = [];
    const e = engineRef.current;
    const bots = Array.from(e.players.values()).filter((p) => p.isBot && p.connected);
    if (bots.length === 0 || e.paused || e.lightsFlickering || e.curtainActive) return;

    if (syncState.phase === 'QUESTION') {
      const q = e.quiz?.questions[e.questionIndex];
      if (!q) return;
      bots.forEach((bot, i) => {
        if (bot.answer !== null) return;
        const delay = 1400 + Math.random() * 2800 + i * 120;
        const t = window.setTimeout(() => {
          const eng = engineRef.current;
          if (eng.phase !== 'QUESTION' || eng.paused || bot.answer !== null) return;
          const isRight = Math.random() < 0.65;
          const wrongChoices = [0, 1, 2, 3].filter((c) => c !== q.correctIndex);
          bot.answer = isRight ? q.correctIndex : wrongChoices[Math.floor(Math.random() * wrongChoices.length)];
          bot.answerTime = eng.timer;
          broadcast();
          const active = Array.from(eng.players.values()).filter((p) => p.connected);
          if (active.length > 0 && active.every((p) => p.answer !== null)) {
            window.setTimeout(() => {
              if (engineRef.current.phase === 'QUESTION') revealQuestion();
            }, 600);
          }
        }, delay);
        timers.push(t);
      });
    } else if (syncState.phase === 'MINIGAME_PLAY') {
      bots
        .filter((b) => e.doomedIds.includes(b.id) && !b.minigameDone)
        .forEach((bot, i) => {
          const delay = 1200 + Math.random() * 2200 + i * 150;
          const t = window.setTimeout(() => {
            const eng = engineRef.current;
            if (eng.phase !== 'MINIGAME_PLAY' || eng.paused || bot.minigameDone || !eng.mg) return;
            const mg = eng.mg;
            if (mg.type === 'poison') {
              const cup = Math.floor(Math.random() * 3);
              bot.minigameDone = true;
              bot.minigameSurvived = cup !== mg.secret.poisonedCup;
              bot.minigameDetail = bot.minigameSurvived ? `Drank ${CHALICE_NAMES[cup]} (Safe!)` : `Drank ${CHALICE_NAMES[cup]} (POISON!)`;
            } else if (mg.type === 'math') {
              const pd = mg.playerData[bot.id];
              if (pd) {
                pd.solved = Math.floor(Math.random() * 6) + 2;
              }
              return;
            } else if (mg.type === 'highlow') {
              const choice = mg.secret.targetRoll <= 7 ? 'high' : 'low';
              const roll = Math.floor(Math.random() * 6) + 1 + (Math.floor(Math.random() * 6) + 1);
              const won = choice === 'high' ? roll > mg.secret.targetRoll : roll < mg.secret.targetRoll;
              bot.minigameDone = true;
              bot.minigameSurvived = won;
              bot.minigameDetail = `Rolled ${roll} (${won ? 'Survived!' : 'Failed!'})`;
            } else if (mg.type === 'wordtrap') {
              const targetLen: number = mg.secret.targetLength || 4;
              const forbiddenList: string[] = Array.isArray(mg.secret.forbidden)
                ? mg.secret.forbidden
                : [mg.secret.forbidden];
              const wordPool: Record<number, string[]> = {
                4: ['QUIZ', 'JUMP', 'BOLD', 'MYTH', 'FLUX', 'GULF', 'WHIZ', 'ZINC', 'CLUB', 'DYAD', 'LYNX', 'PUCK', 'GLOW', 'MIND', 'PACK', 'VEXD'],
                5: ['STUDY', 'BRAIN', 'LOGIC', 'QUICK', 'LIGHT', 'PLANT', 'WORLD', 'GLYPH', 'JUMBO', 'CHUMP', 'BLITZ', 'CRWTH', 'NYMPH', 'FJORD', 'WALTZ', 'PLUCK'],
                6: ['MYSTIC', 'SPHINX', 'QUARTZ', 'RHYTHM', 'PLUCKY', 'JUMBLE', 'FLIGHT', 'BRIGHT', 'CHOMPS', 'KLUDGE', 'ZOMBIE', 'FRIGHT', 'THUMPS', 'BLIGHT', 'CUDGEL', 'WIZARD']
              };
              const candidates = wordPool[targetLen] || wordPool[5];
              const picked = candidates.find((w) => forbiddenList.every((ch) => !w.includes(ch)));
              if (!picked) {
                return;
              }
              mg.secret.submitOrder = mg.secret.submitOrder || [];
              mg.secret.submitOrder.push(bot.id);
              bot.minigameDone = true;
              bot.minigameSurvived = true;
              bot.minigameDetail = `"${picked}" (#${mg.secret.submitOrder.length})`;
            }
            broadcast();
            const allDone = eng.doomedIds.every((id) => {
              const dp = eng.players.get(id);
              return !dp || !dp.connected || dp.minigameDone;
            });
            if (allDone) {
              window.setTimeout(() => {
                if (engineRef.current.phase === 'MINIGAME_PLAY') finishMinigame();
              }, 700);
            }
          }, delay);
          timers.push(t);
        });
    } else if (syncState.phase === 'FINAL_PLAY') {
      const finalRounds = e.quiz?.finalRounds?.length ? e.quiz.finalRounds : DEFAULT_FINAL_ROUNDS;
      const fr = finalRounds[e.finalRoundIndex];
      if (!fr) return;
      bots.forEach((bot, i) => {
        if (bot.finalEliminated || bot.finalStep >= e.exitSteps) return;
        const delay = 1000 + Math.random() * 2000 + i * 100;
        const t = window.setTimeout(() => {
          const eng = engineRef.current;
          if (eng.phase !== 'FINAL_PLAY' || eng.paused || bot.finalEliminated || bot.finalStep >= eng.exitSteps) return;
          bot.finalSelections = fr.statements
            .map((s, idx) => (s.isTrue ? (Math.random() < 0.8 ? idx : -1) : Math.random() < 0.15 ? idx : -1))
            .filter((idx) => idx !== -1);
        }, delay);
        timers.push(t);
      });
    }

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [syncState.phase, syncState.questionIndex, syncState.finalRoundIndex, syncState.paused, syncState.lightsFlickering, syncState.curtainActive]);

  useEffect(() => {
    sfx.setPaused(syncState.paused);

    if (syncState.phase === 'LOBBY' && !syncState.paused) {
      sfx.startLobbyBgm();
    } else if (syncState.phase === 'LOBBY' && syncState.paused) {
      sfx.pauseLobbyBgm();
    } else {
      sfx.stopLobbyBgm();
    }

    if (syncState.curtainActive && !syncState.paused) {
      sfx.startCurtainBgm();
    } else if (syncState.curtainActive && syncState.paused) {
      sfx.pauseCurtainBgm();
    } else {
      sfx.stopCurtainBgm();
    }

    const inQuestionFlow = syncState.phase === 'QUESTION' || syncState.phase === 'QUESTION_REVEAL';
    const shouldPlayQuestionBgm =
      !syncState.paused &&
      !syncState.curtainActive &&
      ((syncState.phase === 'QUESTION' && !syncState.lightsFlickering) || syncState.phase === 'QUESTION_REVEAL');

    if (shouldPlayQuestionBgm) {
      sfx.startQuestionBgm();
    } else if (inQuestionFlow && (syncState.paused || syncState.curtainActive)) {
      sfx.pauseQuestionBgm();
    } else if (!inQuestionFlow) {
      sfx.stopQuestionBgm(true);
    }

    const inMinigameFlow =
      syncState.phase === 'MINIGAME_INTRO' ||
      syncState.phase === 'MINIGAME_PLAY' ||
      syncState.phase === 'MINIGAME_RESULT';
    const shouldPlayMinigameBgm =
      !syncState.paused &&
      !syncState.curtainActive &&
      ((syncState.phase === 'MINIGAME_INTRO' && !syncState.lightsFlickering) ||
        syncState.phase === 'MINIGAME_PLAY' ||
        syncState.phase === 'MINIGAME_RESULT');

    if (shouldPlayMinigameBgm) {
      sfx.startMinigameBgm();
    } else if (inMinigameFlow && (syncState.paused || syncState.curtainActive)) {
      sfx.pauseMinigameBgm();
    } else if (!inMinigameFlow) {
      sfx.stopMinigameBgm(true);
    }

    if (syncState.lightsFlickering && !syncState.curtainActive && !syncState.paused) {
      sfx.startFlickerBgm();
    } else if (syncState.lightsFlickering && syncState.paused) {
      sfx.pauseFlickerBgm();
    } else {
      sfx.stopFlickerBgm();
    }

    const inFinalFlow =
      syncState.phase === 'FINAL_INTRO' ||
      syncState.phase === 'FINAL_PLAY' ||
      syncState.phase === 'FINAL_RESULT';
    if (inFinalFlow && !syncState.curtainActive && !syncState.paused) {
      sfx.startFinalBgm();
    } else if (inFinalFlow && (syncState.paused || syncState.curtainActive)) {
      sfx.pauseFinalBgm();
    } else if (!inFinalFlow) {
      sfx.stopFinalBgm(true);
      sfx.stopFinalDarkFlicker();
    }

    if (syncState.phase === 'GAME_OVER' && !syncState.paused) {
      sfx.startGameOverBgm();
    } else if (syncState.phase === 'GAME_OVER' && syncState.paused) {
      sfx.pauseGameOverBgm();
    } else {
      sfx.stopGameOverBgm(true);
    }
    sfx.stopSuspense();
  }, [syncState.phase, syncState.paused, syncState.lightsFlickering, syncState.curtainActive]);

  useEffect(() => {
    const handleBlurOrHide = () => {
      if (!engineRef.current.paused) {
        autoPausedByBlurRef.current = true;
        engineRef.current.paused = true;
        broadcast();
      }
    };
    const handleFocusOrShow = () => {
      if (document.hidden) return;
      if (autoPausedByBlurRef.current) {
        autoPausedByBlurRef.current = false;
        engineRef.current.paused = false;
        broadcast();
      }
    };
    const handleVisibility = () => {
      if (document.hidden) handleBlurOrHide();
      else handleFocusOrShow();
    };
    window.addEventListener('blur', handleBlurOrHide);
    window.addEventListener('focus', handleFocusOrShow);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleBlurOrHide);
      window.removeEventListener('focus', handleFocusOrShow);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  useEffect(() => {
    return () => {
      sfx.stopSuspense();
      sfx.stopLobbyBgm();
      sfx.stopQuestionBgm(true);
      sfx.stopMinigameBgm(true);
      sfx.stopFlickerBgm();
      sfx.stopCurtainBgm();
      sfx.stopFinalBgm(true);
      sfx.stopFinalDarkFlicker();
      sfx.stopGameOverBgm(true);
      sfx.stopChampionReveal();
    };
  }, []);

  useEffect(() => {
    if (syncState.phase !== lastPhaseRef.current) {
      lastPhaseRef.current = syncState.phase;
    }
  }, [syncState.phase]);

  useEffect(() => {
    if (syncState.phase !== 'GAME_OVER') {
      setGameOverRevealCount(0);
      setChampionRevealed(false);
      sfx.stopChampionReveal();
      return;
    }

    const sorted = [...syncState.players].sort((a, b) => b.score - a.score);
    const winners = syncState.winnerIds?.length
      ? syncState.players.filter((p) => syncState.winnerIds!.includes(p.id))
      : syncState.winnerId
        ? syncState.players.filter((p) => p.id === syncState.winnerId)
        : sorted[0]
          ? [sorted[0]]
          : [];
    const winnerIdSet = new Set(winners.map((w) => w.id));
    const runnerUpsCount = sorted.filter((p) => !winnerIdSet.has(p.id)).length;

    setGameOverRevealCount(0);
    setChampionRevealed(false);

    let elapsedMs = 0;
    let revealed = 0;
    const tickMs = 50;
    const id = window.setInterval(() => {
      if (engineRef.current.paused) return;
      elapsedMs += tickMs;
      if (elapsedMs < 3000) return;

      const stepIndex = Math.floor((elapsedMs - 3000) / 200) + 1;
      if (stepIndex > revealed && revealed < runnerUpsCount) {
        revealed = Math.min(runnerUpsCount, stepIndex);
        setGameOverRevealCount(revealed);
      }
      if (elapsedMs >= 3000 + runnerUpsCount * 200) {
        setChampionRevealed(true);
        sfx.championReveal();
        window.clearInterval(id);
      }
    }, tickMs);

    return () => window.clearInterval(id);
  }, [syncState.phase]);

  const isLoopback = (url: string) => url.includes('localhost') || url.includes('127.0.0.1');
  const configuredRelay = getRelayBaseUrl();
  const activeBaseUrl = configuredRelay || (!isLoopback(lanBaseUrl) ? lanBaseUrl : localBaseUrl || lanBaseUrl);
  const joinUrl = `${activeBaseUrl}/?join=${roomCode}`;
  const qrSvg = generateQrSvg(joinUrl, 156);
  const connectedCount = syncState.players.filter((p) => p.connected).length;

  const isQuestionPhase = syncState.phase === 'QUESTION' || syncState.phase === 'QUESTION_REVEAL';
  const isLobbyPhase = syncState.phase === 'LOBBY';
  const isPoisonPhase =
    (syncState.phase === 'MINIGAME_INTRO' ||
      syncState.phase === 'MINIGAME_PLAY' ||
      syncState.phase === 'MINIGAME_RESULT') &&
    syncState.minigame?.type === 'poison';
  const isMathPhase =
    (syncState.phase === 'MINIGAME_INTRO' ||
      syncState.phase === 'MINIGAME_PLAY' ||
      syncState.phase === 'MINIGAME_RESULT') &&
    syncState.minigame?.type === 'math';
  const isDicePhase =
    (syncState.phase === 'MINIGAME_INTRO' ||
      syncState.phase === 'MINIGAME_PLAY' ||
      syncState.phase === 'MINIGAME_RESULT') &&
    syncState.minigame?.type === 'highlow';
  const isWordTrapPhase =
    (syncState.phase === 'MINIGAME_INTRO' ||
      syncState.phase === 'MINIGAME_PLAY' ||
      syncState.phase === 'MINIGAME_RESULT') &&
    syncState.minigame?.type === 'wordtrap';
  const isFinalPhase =
    syncState.phase === 'FINAL_INTRO' ||
    syncState.phase === 'FINAL_PLAY' ||
    syncState.phase === 'FINAL_RESULT';
  const isGameOverPhase = syncState.phase === 'GAME_OVER';
  const useVoxelStage = isQuestionPhase || isLobbyPhase || isPoisonPhase || isMathPhase || isDicePhase || isWordTrapPhase || isFinalPhase || isGameOverPhase;

  return (
    <div
      className={`${useVoxelStage ? 'voxel-stage' : 'studio-bg'}${syncState.paused ? ' game-paused' : ''}`}
      style={{ display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden' }}
    >
      {isLobbyPhase && <LobbyVoxelBg paused={syncState.paused} />}
      {isQuestionPhase && <ClassroomVoxelBg questionIndex={syncState.questionIndex} paused={syncState.paused} />}
      {isPoisonPhase && <PoisonChaliceVoxelBg paused={syncState.paused} />}
      {isMathPhase && <MathBlitzVoxelBg paused={syncState.paused} />}
      {isDicePhase && <DiceGambleVoxelBg paused={syncState.paused} />}
      {isWordTrapPhase && <ForbiddenLetterVoxelBg paused={syncState.paused} />}
      {isFinalPhase && (
        <FinalEscapeVoxelBg
          playerCount={syncState.players.length}
          darkColumns={syncState.finalDarkCols || 0}
          players={syncState.players}
          paused={syncState.paused}
        />
      )}
      {isGameOverPhase && <GameOverVoxelBg paused={syncState.paused} />}
      <TheaterCurtainOverlay active={!!syncState.curtainActive} paused={syncState.paused} />
      {syncState.paused && (
        <div
          style={{
            position: 'fixed',
            top: 66,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 25,
            padding: '6px 16px',
            borderRadius: 999,
            background: 'rgba(11, 10, 18, 0.86)',
            border: '1px solid rgba(251, 191, 36, 0.5)',
            color: 'var(--gold-bright)',
            fontWeight: 900,
            fontSize: '0.82rem',
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
            pointerEvents: 'none'
          }}
        >
          PAUSED
        </div>
      )}
      {syncState.lightsFlickering && !syncState.curtainActive && (
        <div
          key={`flicker-${syncState.phase}-${syncState.questionIndex}-${syncState.minigame?.type || 'q'}`}
          className="lights-flicker-intro"
        />
      )}
      {syncState.paused && (
        <div style={{ background: 'var(--gold)', color: '#0b0c10', fontWeight: 900, textAlign: 'center', padding: 6, fontSize: '0.9rem', letterSpacing: '0.08em' }}>
          GAME PAUSED BY TEACHER
        </div>
      )}

      <header className="app-header" style={{ position: 'relative', zIndex: 70 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontWeight: 800, fontSize: '1.15rem', letterSpacing: '-0.02em' }}>
          <img
            src="/mr-d-icon.png"
            alt="Mr. D"
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              objectFit: 'cover',
              flexShrink: 0,
              border: '1px solid var(--border-strong)'
            }}
          />
          <div>
            <div>Trivia Night: Last Scholar</div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 500 }}>{syncState.quizTitle}</div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {canInstall && (
            <button
              className="btn btn-gold btn-sm"
              onClick={triggerInstall}
              style={{ borderRadius: 999 }}
            >
              Install App
            </button>
          )}
          {syncState.phase !== 'LOBBY' && (
            <>
              <button
                className="btn btn-secondary btn-icon"
                onClick={() => {
                  autoPausedByBlurRef.current = false;
                  engineRef.current.paused = !engineRef.current.paused;
                  broadcast();
                }}
                title={syncState.paused ? 'Resume' : 'Pause'}
                aria-label={syncState.paused ? 'Resume' : 'Pause'}
                style={{ borderRadius: 999 }}
              >
                {syncState.paused ? <IconPlay size={15} /> : <IconPause size={15} />}
              </button>
              <button
                className="btn btn-secondary btn-icon"
                onClick={skipPhase}
                title="Next / Skip"
                aria-label="Next / Skip"
                style={{ borderRadius: 999 }}
              >
                <IconSkip size={15} />
              </button>
              <button
                className="btn btn-secondary btn-icon"
                onClick={() => openConfirmLobby('same_room')}
                title="Back to Lobby"
                aria-label="Back to Lobby"
                style={{ borderRadius: 999 }}
              >
                <IconRotateCcw size={15} />
              </button>
            </>
          )}
          <button
            className="btn btn-secondary btn-icon"
            onClick={() => {
              setSettingsOpen((v) => !v);
              setKickOpen(false);
            }}
            title="Audio Settings"
            aria-label="Audio Settings"
            style={{ borderRadius: 999 }}
          >
            <IconSliders size={15} />
          </button>
          <button
            className="btn btn-secondary btn-icon"
            onClick={() => {
              setKickOpen((v) => !v);
              setSettingsOpen(false);
            }}
            title={`Players (${syncState.players.length}/${MAX_PLAYERS})`}
            aria-label={`Players (${syncState.players.length}/${MAX_PLAYERS})`}
            style={{ borderRadius: 999 }}
          >
            <IconUsers size={15} />
          </button>
          {syncState.phase === 'LOBBY' && (
            <button
              className="btn btn-secondary btn-icon"
              onClick={onOpenEditor}
              title="Question Editor"
              aria-label="Question Editor"
              style={{ borderRadius: 999 }}
            >
              <IconEdit size={15} />
            </button>
          )}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 14px', borderRadius: 999, background: 'var(--bg-elevated)', border: '1px solid var(--border-strong)', fontSize: '0.9rem' }}>
            <span style={{ color: 'var(--text-secondary)' }}>Room</span>
            <strong className="tabular" style={{ color: 'var(--gold-bright)', letterSpacing: '0.14em', fontSize: '1.05rem' }}>
              {roomCode}
            </strong>
          </div>
        </div>
      </header>

      <main ref={stageRef} style={{ flex: 1, overflowY: 'auto', overscrollBehavior: 'contain', padding: '20px 36px 28px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <div
          style={{
            width: '100%',
            maxWidth: 1180,
            margin:
              isQuestionPhase ||
              syncState.phase.startsWith('MINIGAME_') ||
              syncState.phase.startsWith('FINAL_')
                ? '6px 0 0'
                : 'auto 0'
          }}
        >
          {syncState.phase === 'LOBBY' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 310px) 1fr', gap: 22, alignItems: 'stretch', maxWidth: 880, margin: '0 auto' }}>
              <div style={{ background: 'rgba(11, 10, 18, 0.22)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', border: '1px solid rgba(255, 255, 255, 0.16)', borderRadius: 'var(--radius-lg)', padding: '18px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28)' }}>
                <div style={{ color: 'var(--text-secondary)', fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {peerReady ? 'Scan to Join' : 'Starting...'}
                </div>
                <div style={{ display: 'inline-block', padding: 8, background: '#f5f3ef', borderRadius: 12, margin: '10px auto' }} dangerouslySetInnerHTML={{ __html: qrSvg }} />
                <div style={{ fontSize: '0.78rem', color: 'var(--gold-bright)', fontWeight: 600, wordBreak: 'break-all', marginBottom: 6 }}>
                  {joinUrl}
                </div>
                <div className="tabular" style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '0.18em', margin: '2px 0 10px' }}>
                  {roomCode}
                </div>
                <button
                  className="btn btn-primary"
                  style={{ width: '100%', fontSize: '0.95rem', padding: '11px 14px' }}
                  disabled={connectedCount === 0}
                  onClick={startGame}
                >
                  Start ({connectedCount})
                </button>
              </div>

              <div style={{ background: 'rgba(11, 10, 18, 0.2)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)', border: '1px solid rgba(255, 255, 255, 0.16)', borderRadius: 'var(--radius-lg)', padding: '18px 22px', minHeight: 300, display: 'flex', flexDirection: 'column', boxShadow: '0 12px 32px rgba(0, 0, 0, 0.28)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <h2 style={{ margin: 0, fontSize: '1.15rem', letterSpacing: '-0.02em' }}>
                      Players ({syncState.players.length}/{MAX_PLAYERS})
                    </h2>
                    {syncState.players.length >= MAX_PLAYERS && (
                      <span className="badge badge-doomed">FULL</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <button
                      className="btn btn-secondary btn-icon"
                      disabled={syncState.players.length >= MAX_PLAYERS}
                      onClick={() => addBots(5)}
                      title={syncState.players.length >= MAX_PLAYERS ? 'Room is full (25/25)' : 'Add 5 Practice Bots'}
                      aria-label="Add 5 Practice Bots"
                    >
                      <IconBot size={15} />
                    </button>
                    {syncState.players.some((p) => p.isBot) && (
                      <button
                        className="btn btn-ghost btn-icon"
                        style={{ color: 'var(--text-secondary)' }}
                        onClick={clearBots}
                        title="Clear Bots"
                        aria-label="Clear Bots"
                      >
                        <IconX size={15} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="lobby-grid-40" style={{ gap: 16 }}>
                  {syncState.players.length ? (
                    syncState.players.map((p) => (
                      <div
                        key={p.id}
                        className="glass-panel"
                        style={{
                          display: 'inline-flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 4,
                          padding: '8px 10px',
                          borderRadius: 'var(--radius-md)',
                          opacity: p.connected ? 1 : 0.45
                        }}
                      >
                        <PlayerAvatar avatar={p.avatar} alive={p.alive} size={38} />
                        <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f5f3ef', textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}>
                          {p.name}
                        </span>
                      </div>
                    ))
                  ) : (
                    <div className="prose-cap" style={{ color: 'var(--text-secondary)', margin: 'auto', textAlign: 'center', fontSize: '0.9rem' }}>
                      Scan the QR code to join Room <strong>{roomCode}</strong>.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {(syncState.phase === 'QUESTION' || syncState.phase === 'QUESTION_REVEAL') && syncState.question && !syncState.curtainActive && (
            <div key={`q-stage-${syncState.questionIndex}`}>
              <div
                style={{
                  height: 62,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                  opacity: syncState.lightsFlickering || syncState.curtainActive ? 0 : 1,
                  transition: 'opacity 220ms ease',
                  pointerEvents: 'none'
                }}
              >
                <div
                  className={`glass-panel tabular${syncState.timer <= 5 && syncState.timer > 0 ? ' timer-urgent' : ''}`}
                  style={{
                    fontWeight: 900,
                    fontSize: 'clamp(2.4rem, 4vw, 3.3rem)',
                    lineHeight: 1,
                    letterSpacing: '-0.02em',
                    padding: '8px 24px',
                    borderRadius: 999,
                    minWidth: 116,
                    textAlign: 'center',
                    color: syncState.timer <= 5 && syncState.timer > 0 ? 'var(--crimson-bright)' : 'var(--gold-bright)',
                    textShadow: '0 4px 18px rgba(0,0,0,0.95)'
                  }}
                >
                  {syncState.timer}s
                </div>
              </div>
              <div
                className="question-box glass-panel part-q-num"
                style={{
                  maxWidth: 920,
                  margin: '0 auto 16px',
                  borderRadius: 'var(--radius-lg)',
                  padding: '20px 28px',
                  textAlign: 'center'
                }}
              >
                <div style={{ fontSize: '0.85rem', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--gold-bright)' }} className="tabular part-q-num">
                  Question {syncState.questionIndex + 1}
                </div>
                <h1 className="part-q-prompt" style={{ fontSize: 'clamp(1.45rem, 2.4vw, 2.15rem)', fontWeight: 800, letterSpacing: '-0.025em', lineHeight: 1.28, margin: '10px auto 0', maxWidth: '42ch', color: '#f5f3ef' }}>
                  {syncState.question.prompt}
                </h1>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14, maxWidth: 920, margin: '0 auto' }}>
                {syncState.question.options.map((opt, idx) => {
                  const isReveal = syncState.phase === 'QUESTION_REVEAL';
                  const isCorrect = isReveal && idx === syncState.question?.correctIndex;
                  return (
                    <div
                      key={idx}
                      className="option-card glass-panel part-q-opt"
                      style={{
                        animationDelay: `${6.55 + idx * 0.09}s`,
                        borderRadius: 'var(--radius-md)',
                        padding: '14px 18px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 14,
                        fontSize: '1.22rem',
                        fontWeight: 700,
                        color: isCorrect ? 'var(--emerald)' : '#f5f3ef',
                        borderColor: isCorrect ? 'rgba(16, 185, 129, 0.6)' : undefined,
                        opacity: isReveal && !isCorrect ? 0.38 : 1,
                        transition: 'color 180ms var(--ease-out), opacity 180ms ease, border-color 180ms ease'
                      }}
                    >
                      <span
                        style={{
                          fontWeight: 900,
                          fontSize: '1.25rem',
                          color: isCorrect ? 'var(--emerald)' : 'var(--gold-bright)',
                          minWidth: 26
                        }}
                      >
                        {LETTERS[idx]}.
                      </span>
                      <div>{opt}</div>
                    </div>
                  );
                })}
              </div>
              <div
                className="explanation-card glass-panel"
                style={{
                  marginTop: 16,
                  padding: '14px 24px',
                  borderRadius: 'var(--radius-md)',
                  textAlign: 'center',
                  maxWidth: 920,
                  minHeight: 84,
                  marginLeft: 'auto',
                  marginRight: 'auto',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  opacity: syncState.phase === 'QUESTION_REVEAL' && syncState.question.explanation?.trim() ? 1 : 0,
                  pointerEvents: syncState.phase === 'QUESTION_REVEAL' && syncState.question.explanation?.trim() ? 'auto' : 'none',
                  transition: 'opacity 220ms var(--ease-out)'
                }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--gold-bright)', marginBottom: 4 }}>
                  Explanation
                </div>
                <div style={{ fontSize: '1.05rem', lineHeight: 1.45, color: '#f5f3ef', fontWeight: 600 }}>
                  {syncState.phase === 'QUESTION_REVEAL' && syncState.question.explanation?.trim()
                    ? syncState.question.explanation
                    : '\u00A0'}
                </div>
              </div>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  gap: 20,
                  marginTop: 18,
                  minHeight: 92,
                  alignItems: 'flex-end'
                }}
              >
                {syncState.players.map((p) => {
                  const isDone = syncState.phase === 'QUESTION_REVEAL' || p.answer !== null;
                  return (
                    <div
                      key={p.id}
                      className={`player-unit glass-panel ${isDone ? 'is-done' : 'is-small'}`}
                      style={{
                        padding: '8px 12px',
                        borderRadius: 'var(--radius-md)',
                        minWidth: 74,
                        opacity: p.connected ? (isDone ? 1 : 0.78) : 0.35
                      }}
                    >
                      <PlayerAvatar avatar={p.avatar} alive={p.alive} size={42} />
                      <span
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 700,
                          color: isDone && syncState.phase === 'QUESTION' ? 'var(--gold-bright)' : '#f5f3ef',
                          textShadow: '0 2px 8px rgba(0,0,0,0.95)'
                        }}
                      >
                        {p.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(syncState.phase === 'MINIGAME_INTRO' || syncState.phase === 'MINIGAME_PLAY' || syncState.phase === 'MINIGAME_RESULT') && syncState.minigame && !syncState.curtainActive && (
            <>
              <div
                style={{
                  height: 62,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: 12,
                  opacity: !syncState.lightsFlickering && !syncState.curtainActive && syncState.phase !== 'MINIGAME_INTRO' ? 1 : 0,
                  transition: 'opacity 220ms ease',
                  pointerEvents: 'none'
                }}
              >
                <div
                  className={`glass-panel tabular${syncState.timer <= 5 && syncState.timer > 0 ? ' timer-urgent' : ''}`}
                  style={{
                    fontWeight: 900,
                    fontSize: 'clamp(2.4rem, 4vw, 3.3rem)',
                    lineHeight: 1,
                    letterSpacing: '-0.02em',
                    padding: '8px 24px',
                    borderRadius: 999,
                    minWidth: 116,
                    textAlign: 'center',
                    color: syncState.timer <= 5 && syncState.timer > 0 ? 'var(--crimson-bright)' : 'var(--gold-bright)',
                    textShadow: '0 4px 18px rgba(0,0,0,0.95)'
                  }}
                >
                  {syncState.timer}s
                </div>
              </div>
              <div
                className="killing-banner glass-panel part-mg-title"
                style={{
                  borderRadius: 'var(--radius-lg)',
                  padding: '22px 28px',
                  textAlign: 'center',
                  marginBottom: 20,
                  maxWidth: 820,
                  marginLeft: 'auto',
                  marginRight: 'auto'
                }}
              >
                <div className="part-mg-title" style={{ fontSize: '0.8rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--crimson-bright)' }}>
                  The Killing Floor
                </div>
                <h1 className="part-mg-title" style={{ fontSize: 'clamp(1.8rem, 3vw, 2.6rem)', fontWeight: 900, color: 'var(--crimson-bright)', margin: '6px 0 8px', letterSpacing: '-0.025em' }}>
                  {syncState.minigame.title}
                </h1>
                <p className="prose-cap part-mg-instruction" style={{ fontSize: '1.15rem', margin: '0 auto', color: '#f5f3ef' }}>
                  {syncState.minigame.instruction}
                </p>
                {syncState.minigame.type === 'poison' && (
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 26, marginTop: 18 }}>
                    {[0, 1, 2].map((cupIdx) => {
                      const isRes = syncState.phase === 'MINIGAME_RESULT';
                      const isPoisoned = isRes && syncState.minigame?.revealData?.poisonedCup === cupIdx;
                      const isSafe = isRes && !isPoisoned;
                      return (
                        <div
                          key={cupIdx}
                          className={syncState.phase === 'MINIGAME_PLAY' ? 'chalice-btn' : ''}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 4
                          }}
                        >
                          <AnimatedVoxelChalice
                            variant={cupIdx as 0 | 1 | 2}
                            poisoned={isPoisoned}
                            paused={syncState.paused}
                            size={96}
                          />
                          <span style={{ fontSize: '0.82rem', fontWeight: 800, color: isPoisoned ? 'var(--crimson-bright)' : isSafe ? 'var(--emerald)' : '#f5f3ef' }}>
                            {CHALICE_NAMES[cupIdx]}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
                {syncState.phase === 'MINIGAME_RESULT' && syncState.minigame.type === 'poison' && syncState.minigame.revealData && (
                  <div style={{ marginTop: 12, fontWeight: 800, color: 'var(--crimson-bright)' }}>
                    Poisoned Chalice: {CHALICE_NAMES[syncState.minigame.revealData.poisonedCup]}
                  </div>
                )}
                {syncState.minigame.type === 'math' && (
                  <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
                    <VoxelMathCube size={76} />
                  </div>
                )}
                {syncState.minigame.type === 'highlow' && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 14 }}>
                    <VoxelDicePair size={52} rolling={syncState.phase === 'MINIGAME_PLAY'} />
                    <div style={{ fontWeight: 800, color: 'var(--gold-bright)' }}>
                      Host Target Roll: {syncState.minigame.publicData.targetRoll}
                    </div>
                  </div>
                )}
                {syncState.minigame.type === 'wordtrap' && (() => {
                  const forbiddenList: string[] = Array.isArray(syncState.minigame.publicData.forbidden)
                    ? syncState.minigame.publicData.forbidden
                    : [syncState.minigame.publicData.forbidden];
                  const targetLen: number = syncState.minigame.publicData.targetLength || 4;
                  return (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 14, flexWrap: 'wrap' }}>
                      <VoxelTrapLock size={72} letter={forbiddenList.join('')} />
                      <div className="trap-slam" style={{ fontWeight: 800, color: 'var(--crimson-bright)' }}>
                        Forbidden: {forbiddenList.join(', ')} · Exact {targetLen} Letters
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div
                className="results-scroll"
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'center',
                  alignItems: 'flex-end',
                  gap: 22,
                  marginTop: 20,
                  paddingTop: 12
                }}
              >
                {syncState.players
                  .filter(
                    (p) =>
                      (syncState.doomedIds.includes(p.id) &&
                        (p.alive || syncState.phase === 'MINIGAME_RESULT')) ||
                      (syncState.phase === 'MINIGAME_RESULT' && p.minigameDetail === 'Lowest total score')
                  )
                  .map((p) => {
                    const isRes = syncState.phase === 'MINIGAME_RESULT';
                    const isDone = isRes || p.minigameDone;
                    return (
                      <div
                        key={p.id}
                        className={`doomed-card player-unit glass-panel ${isDone ? 'is-done' : 'is-small'}${syncState.phase === 'MINIGAME_INTRO' ? ' doomed-tremble' : ''}`}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 'var(--radius-md)',
                          minWidth: 80,
                          textShadow: '0 2px 10px rgba(0,0,0,0.95)'
                        }}
                      >
                        <PlayerAvatar avatar={p.avatar} alive={isRes ? p.minigameSurvived : p.alive} size={44} />
                        <div style={{ fontWeight: 800, fontSize: '0.9rem', color: isRes ? (p.minigameSurvived ? 'var(--emerald)' : 'var(--ghost)') : isDone ? 'var(--gold-bright)' : '#f5f3ef' }}>
                          {p.name}
                        </div>
                        <div style={{ height: 18, fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                          {isRes ? (p.minigameSurvived ? 'Survived' : 'Ghost') : '\u00A0'}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </>
          )}

          {(syncState.phase === 'FINAL_INTRO' || syncState.phase === 'FINAL_PLAY' || syncState.phase === 'FINAL_RESULT') && (
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 14, opacity: syncState.curtainActive ? 0 : 1, transition: 'opacity 220ms ease' }}>
              <div
                className={`glass-panel tabular${syncState.timer <= 5 && syncState.timer > 0 ? ' timer-urgent' : ''}`}
                style={{
                  fontWeight: 900,
                  fontSize: 'clamp(2.4rem, 4vw, 3.3rem)',
                  lineHeight: 1,
                  letterSpacing: '-0.02em',
                  padding: '8px 24px',
                  borderRadius: 999,
                  minWidth: 116,
                  textAlign: 'center',
                  color: syncState.timer <= 5 && syncState.timer > 0 ? 'var(--crimson-bright)' : 'var(--gold-bright)',
                  textShadow: '0 4px 18px rgba(0,0,0,0.95)'
                }}
              >
                {syncState.timer}s
              </div>
            </div>
          )}

          {syncState.phase === 'FINAL_INTRO' && !syncState.curtainActive && (
            <div className="winner-hero" style={{ textAlign: 'center', background: 'rgba(8, 7, 15, 0.72)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', border: '1px solid rgba(251, 191, 36, 0.58)', borderRadius: 'var(--radius-lg)', padding: 34, boxShadow: '0 16px 40px rgba(0,0,0,0.65)' }}>
              <div className="badge badge-gold">FINAL ROUND</div>
              <h1 style={{ fontSize: '2.6rem', letterSpacing: '-0.025em', margin: '12px 0 8px' }}>The Final Escape Race!</h1>
              <p className="prose-cap" style={{ fontSize: '1.15rem', color: 'var(--text-secondary)', margin: '0 auto' }}>
                Tap <strong>1 or 2 true statements</strong> on your phone to walk 1 tile per correct answer toward the Exit ({syncState.exitSteps} tiles).{' '}
                <strong>4 tiles go dark after Question 2, then +2 tiles every question!</strong>
              </p>
            </div>
          )}

          {(syncState.phase === 'FINAL_PLAY' || syncState.phase === 'FINAL_RESULT') && syncState.finalRound && (() => {
            const escapedCount = syncState.players.filter((p) => !p.finalEliminated && p.finalStep >= syncState.exitSteps).length;
            const eliminatedCount = syncState.players.filter((p) => p.finalEliminated).length;
            const onBridgeCount = syncState.players.filter((p) => !p.finalEliminated && p.finalStep < syncState.exitSteps).length;
            return (
              <div style={{ background: 'rgba(8, 7, 15, 0.72)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', border: '1px solid rgba(255, 255, 255, 0.28)', borderRadius: 'var(--radius-lg)', padding: '18px 26px', maxWidth: 920, margin: '0 auto', textAlign: 'center', boxShadow: '0 16px 40px rgba(0,0,0,0.65)' }}>
                <h2 style={{ margin: 0, fontSize: '1.5rem', letterSpacing: '-0.02em' }}>
                  {syncState.finalRound.prompt}
                </h2>
                {syncState.phase === 'FINAL_RESULT' && (
                  <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 12 }}>
                    {syncState.finalRound.statements.map((s, idx) => (
                      <span key={idx} className={`badge ${s.isTrue ? 'badge-alive' : 'badge-doomed'}`}>
                        {s.isTrue ? '✓' : '✕'} {s.text}
                      </span>
                    ))}
                  </div>
                )}
                <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap', marginTop: 12 }}>
                  <span className="badge badge-alive">Escaped 🏅: {escapedCount}</span>
                  <span className="badge badge-gold">On Bridge: {onBridgeCount}</span>
                  <span className="badge badge-doomed">Eliminated: {eliminatedCount}</span>
                </div>
              </div>
            );
          })()}

          {syncState.phase === 'GAME_OVER' && (() => {
            const sorted = [...syncState.players].sort((a, b) => b.score - a.score);
            const winners = syncState.winnerIds?.length
              ? syncState.players.filter((p) => syncState.winnerIds!.includes(p.id))
              : syncState.winnerId
                ? syncState.players.filter((p) => p.id === syncState.winnerId)
                : sorted[0]
                  ? [sorted[0]]
                  : [];
            const winnerIdSet = new Set(winners.map((w) => w.id));
            const runnerUps = sorted.filter((p) => !winnerIdSet.has(p.id));
            const primaryWinner = winners[0];
            const confettiColors = ['#fbbf24', '#ef4444', '#22d3ee', '#34d399', '#a78bfa'];
            return (
              <>
                {championRevealed && (
                  <div className="winner-hero winner-burst" style={{ position: 'relative', overflow: 'hidden', textAlign: 'center', background: 'rgba(8, 7, 15, 0.74)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', border: '1px solid rgba(251, 191, 36, 0.62)', borderRadius: 'var(--radius-lg)', padding: 34, marginBottom: 22, boxShadow: '0 18px 46px rgba(0,0,0,0.72)' }}>
                    <div aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
                      {Array.from({ length: 28 }, (_, cIdx) => {
                        const left = ((cIdx * 37) % 96) + 2;
                        const delay = ((cIdx * 19) % 24) * 0.1;
                        const dur = 2.2 + ((cIdx * 13) % 10) * 0.12;
                        const w = cIdx % 2 === 0 ? 8 : 6;
                        const h = cIdx % 3 === 0 ? 14 : 9;
                        return (
                          <span
                            key={cIdx}
                            className="confetti-piece"
                            style={{
                              left: `${left}%`,
                              width: w,
                              height: h,
                              background: confettiColors[cIdx % confettiColors.length],
                              animationDelay: `${delay}s`,
                              animationDuration: `${dur}s`
                            }}
                          />
                        );
                      })}
                    </div>
                    <div style={{ position: 'relative', zIndex: 1 }}>
                      <div className="badge badge-gold">CHAMPION</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, flexWrap: 'wrap', margin: '10px 0', color: 'var(--gold-bright)' }}>
                        {primaryWinner ? (
                          <PlayerAvatar avatar={primaryWinner.avatar} alive={primaryWinner.alive} size={64} />
                        ) : (
                          <IconTrophy size={48} />
                        )}
                      </div>
                      <h1 style={{ fontSize: '2.4rem', letterSpacing: '-0.025em', margin: '0 0 6px' }}>
                        {primaryWinner
                          ? `${primaryWinner.name}${!primaryWinner.finalEliminated && primaryWinner.finalStep >= syncState.exitSteps ? ' 🏅' : ''}`
                          : 'Game Complete'}
                      </h1>
                      {primaryWinner && (
                        <div className="tabular" style={{ color: 'var(--gold-bright)', fontWeight: 800, fontSize: '1.25rem' }}>
                          ₱{primaryWinner.score.toLocaleString()} ·{' '}
                          {!primaryWinner.finalEliminated && primaryWinner.finalStep >= syncState.exitSteps
                            ? 'Escaped!'
                            : primaryWinner.alive
                              ? 'Survived!'
                              : 'Ghost Champion!'}
                        </div>
                      )}
                      <div style={{ marginTop: 20, display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <button className="btn btn-primary" onClick={startGame}>
                          Play Again
                        </button>
                        <button className="btn btn-secondary" onClick={() => openConfirmLobby('new_room')}>
                          Back to Lobby (New Room)
                        </button>
                      </div>
                    </div>
                  </div>
                )}
                {runnerUps.length > 0 && gameOverRevealCount > 0 && (
                  <div className="results-scroll" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 10 }}>
                    {runnerUps.map((p, i) => {
                      const fromBottomRank = runnerUps.length - 1 - i; // 0 = last place, runnerUps.length - 1 = 2nd place
                      const isShown = fromBottomRank < gameOverRevealCount;
                      const placeNum = i + 2;
                      return (
                        <div
                          key={p.id}
                          className={`lb-row${isShown ? ' lb-flicker-in' : ''}`}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px 16px',
                            background: 'rgba(8, 7, 15, 0.72)',
                            backdropFilter: 'blur(12px)',
                            WebkitBackdropFilter: 'blur(12px)',
                            border: '1px solid rgba(255, 255, 255, 0.24)',
                            borderRadius: 'var(--radius-md)',
                            fontWeight: 700,
                            opacity: isShown ? 1 : 0,
                            visibility: isShown ? 'visible' : 'hidden'
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <span>#{placeNum}</span>
                            <PlayerAvatar avatar={p.avatar} alive={p.alive} size={24} />
                            <span>
                              {p.name}
                              {!p.finalEliminated && p.finalStep >= syncState.exitSteps ? (
                                <span title="Escaped!" style={{ marginLeft: 6 }}>🏅</span>
                              ) : null}
                            </span>
                          </span>
                          <span className="tabular" style={{ color: 'var(--gold-bright)' }}>
                            ₱{p.score.toLocaleString()}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            );
          })()}
        </div>
      </main>

      {/* Origin-aware Audio Settings popover (top right) */}
      <div
        style={{
          position: 'fixed',
          top: 72,
          right: 24,
          width: 280,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-strong)',
          borderRadius: 'var(--radius-md)',
          padding: 14,
          boxShadow: 'var(--shadow-card)',
          zIndex: 75,
          transformOrigin: 'top right',
          opacity: settingsOpen ? 1 : 0,
          transform: settingsOpen ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(-6px)',
          filter: settingsOpen ? 'blur(0px)' : 'blur(2px)',
          pointerEvents: settingsOpen ? 'auto' : 'none',
          transition: settingsOpen
            ? 'transform 180ms var(--ease-out), opacity 180ms ease, filter 180ms ease'
            : 'transform 140ms var(--ease-out), opacity 140ms ease, filter 140ms ease',
          display: 'flex',
          flexDirection: 'column',
          gap: 12
        }}
      >
        <div style={{ fontWeight: 800, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Audio Settings</span>
          <button className="btn-ghost" style={{ padding: '4px 6px' }} onClick={() => setSettingsOpen(false)} aria-label="Close Settings">
            <IconX size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <button
              className={`btn btn-sm ${ambientMuted ? 'btn-secondary' : 'btn-gold'}`}
              onClick={() => {
                const next = !ambientMuted;
                setAmbientMuted(next);
                sfx.setMusicMuted(next);
              }}
            >
              <IconMusic size={14} /> {ambientMuted ? 'Music Muted' : 'Music On'}
            </button>
            <strong className="tabular" style={{ fontSize: '0.82rem', color: 'var(--gold-bright)' }}>
              {musicVol} / 10
            </strong>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={musicVol}
            onChange={(e) => {
              const val = Number(e.target.value);
              setMusicVol(val);
              sfx.setMusicVolume(val);
              if (ambientMuted && val > 0) {
                setAmbientMuted(false);
                sfx.setMusicMuted(false);
              }
            }}
            aria-label="Music Volume"
            style={{ width: '100%', accentColor: 'var(--gold)' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <button
              className={`btn btn-sm ${muted ? 'btn-secondary' : 'btn-primary'}`}
              onClick={() => {
                const next = !muted;
                setMuted(next);
                sfx.setSfxMuted(next);
                if (!next) sfx.join();
              }}
            >
              {muted ? <><IconVolumeOff size={14} /> SFX Muted</> : <><IconVolumeOn size={14} /> SFX On</>}
            </button>
            <strong className="tabular" style={{ fontSize: '0.82rem', color: 'var(--gold-bright)' }}>
              {sfxVol} / 10
            </strong>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            step={1}
            value={sfxVol}
            onChange={(e) => {
              const val = Number(e.target.value);
              setSfxVol(val);
              sfx.setSfxVolume(val);
              if (muted && val > 0) {
                setMuted(false);
                sfx.setSfxMuted(false);
              }
              sfx.tick();
            }}
            aria-label="Sound Effects Volume"
            style={{ width: '100%', accentColor: 'var(--crimson)' }}
          />
        </div>

        <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
            Tablet Relay URL (optional)
          </label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              type="url"
              placeholder="https://your-server.onrender.com"
              value={relayInput}
              onChange={(e) => setRelayInput(e.target.value)}
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: '0.78rem',
                padding: '6px 8px',
                borderRadius: 8,
                background: 'var(--bg-elevated)',
                color: 'var(--text-primary)',
                border: '1px solid var(--border-strong)'
              }}
            />
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => {
                const saved = setRelayBaseUrl(relayInput);
                setRelayInput(saved);
                setPeerReady(false);
                setRelayTick((t) => t + 1);
              }}
            >
              Save
            </button>
          </div>
        </div>
      </div>

      {/* Origin-aware Kick Player popover */}
      <div
        style={{
          position: 'fixed',
          top: 72,
          right: 24,
          width: 300,
          maxHeight: 340,
          overflowY: 'auto',
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-strong)',
          borderRadius: 'var(--radius-md)',
          padding: 14,
          boxShadow: 'var(--shadow-card)',
          zIndex: 75,
          transformOrigin: 'top right',
          opacity: kickOpen ? 1 : 0,
          transform: kickOpen ? 'scale(1) translateY(0)' : 'scale(0.95) translateY(-6px)',
          filter: kickOpen ? 'blur(0px)' : 'blur(2px)',
          pointerEvents: kickOpen ? 'auto' : 'none',
          transition: kickOpen
            ? 'transform 180ms var(--ease-out), opacity 180ms ease, filter 180ms ease'
            : 'transform 140ms var(--ease-out), opacity 140ms ease, filter 140ms ease'
        }}
      >
        <div style={{ fontWeight: 800, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Connected Students</span>
          <button className="btn-ghost" style={{ padding: '4px 6px' }} onClick={() => setKickOpen(false)} aria-label="Close">
            <IconX size={15} />
          </button>
        </div>
        {syncState.players.length === 0 ? (
          <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No students connected yet.</div>
        ) : (
          syncState.players.map((p) => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 6px', borderBottom: '1px solid var(--border-subtle)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <PlayerAvatar avatar={p.avatar} alive={p.alive} size={24} />
                <span>{p.name}</span>
              </span>
              <button
                className="btn-ghost"
                style={{ color: 'var(--crimson-bright)', padding: '4px 8px', fontSize: '0.85rem' }}
                onClick={() => kickPlayer(p.id)}
              >
                Kick
              </button>
            </div>
          ))
        )}
      </div>
      {confirmLobbyMode !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-lobby-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 90,
            background: 'rgba(5, 4, 10, 0.72)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            display: 'grid',
            placeItems: 'center',
            padding: 24
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 420,
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)',
              borderRadius: 'var(--radius-lg)',
              padding: '24px 26px',
              boxShadow: 'var(--shadow-card)',
              textAlign: 'center'
            }}
          >
            <h2 id="confirm-lobby-title" style={{ margin: '0 0 10px', fontSize: '1.35rem', letterSpacing: '-0.02em' }}>
              Are you sure?
            </h2>
            <p style={{ margin: '0 0 20px', color: 'var(--text-secondary)', fontSize: '0.96rem', lineHeight: 1.5 }}>
              {confirmLobbyMode === 'new_room'
                ? 'Returning to the Lobby here will generate a new room code and clear the current players.'
                : 'Returning to the Lobby will end the current game and reset all scores and progress.'}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
              <button className="btn btn-secondary" onClick={cancelConfirmLobby}>
                Cancel
              </button>
              <button className="btn btn-primary" onClick={proceedConfirmLobby}>
                Yes, Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
