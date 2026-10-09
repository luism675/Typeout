import { create } from 'zustand';
import { getWordForRound, SupportedLanguage } from '../utils/dictionary';

export type DuelPhase = 'IDLE' | 'STANDOFF' | 'DRAW' | 'RESOLUTION' | 'GAME_OVER';

export interface DuelTelemetry {
  wpm: number;
  accuracy: number;
  combo: number;
}

interface DuelState {
  phase: DuelPhase;
  round: number;
  maxRounds: number;
  playerHp: number;
  opponentHp: number;
  targetWord: string;
  winner: 'PLAYER' | 'OPPONENT' | null;
  lastRoundWinner: 'PLAYER' | 'OPPONENT' | null;
  language: SupportedLanguage;
  lastTelemetry: DuelTelemetry | null;
  countdown: number | null;

  // Actions
  startMatch: () => void;
  setLanguage: (lang: SupportedLanguage) => void;
  setCountdown: (count: number | null) => void;
  prepareStandoff: (nextWord: string) => void;
  triggerDraw: () => void;
  resolvePlayerShot: (telemetry?: DuelTelemetry) => void;
  resolveOpponentShot: () => void;
  nextRound: () => void;
  resetMatch: () => void;
}

const INITIAL_HP = 3;
const MAX_ROUNDS = 5;

export const useDuelStore = create<DuelState>((set, get) => ({
  phase: 'IDLE',
  round: 1,
  maxRounds: MAX_ROUNDS,
  playerHp: INITIAL_HP,
  opponentHp: INITIAL_HP,
  targetWord: '',
  winner: null,
  lastRoundWinner: null,
  language: 'ES',
  lastTelemetry: null,
  countdown: null,

  setLanguage: (language: SupportedLanguage) => {
    set({ language });
  },

  setCountdown: (countdown: number | null) => {
    set({ countdown });
  },

  startMatch: () => {
    const initialRound = 1;
    const currentLang = get().language;
    set({
      phase: 'STANDOFF',
      round: initialRound,
      maxRounds: MAX_ROUNDS,
      playerHp: INITIAL_HP,
      opponentHp: INITIAL_HP,
      targetWord: getWordForRound(initialRound, currentLang),
      winner: null,
      lastRoundWinner: null,
      lastTelemetry: null,
      countdown: 3,
    });
  },

  prepareStandoff: (nextWord: string) => {
    set({
      phase: 'STANDOFF',
      targetWord: nextWord,
    });
  },

  triggerDraw: () => {
    if (get().phase !== 'STANDOFF') return;
    set({ phase: 'DRAW' });
  },

  resolvePlayerShot: (telemetry) => {
    const { phase, opponentHp, round, maxRounds } = get();
    if (phase !== 'DRAW') return;

    const nextOpponentHp = Math.max(0, opponentHp - 1);
    const isGameOver = nextOpponentHp === 0 || round >= maxRounds;

    set({
      opponentHp: nextOpponentHp,
      phase: isGameOver ? 'GAME_OVER' : 'RESOLUTION',
      lastRoundWinner: 'PLAYER',
      winner: nextOpponentHp === 0 ? 'PLAYER' : isGameOver ? (get().playerHp > nextOpponentHp ? 'PLAYER' : 'OPPONENT') : null,
      lastTelemetry: telemetry ?? null,
    });
  },

  resolveOpponentShot: () => {
    const { phase, playerHp, round, maxRounds } = get();
    if (phase !== 'DRAW') return;

    const nextPlayerHp = Math.max(0, playerHp - 1);
    const isGameOver = nextPlayerHp === 0 || round >= maxRounds;

    set({
      playerHp: nextPlayerHp,
      phase: isGameOver ? 'GAME_OVER' : 'RESOLUTION',
      lastRoundWinner: 'OPPONENT',
      winner: nextPlayerHp === 0 ? 'OPPONENT' : isGameOver ? (nextPlayerHp > get().opponentHp ? 'PLAYER' : 'OPPONENT') : null,
    });
  },

  nextRound: () => {
    const nextRoundNumber = get().round + 1;
    const currentLang = get().language;

    set({
      round: nextRoundNumber,
      phase: 'STANDOFF',
      targetWord: getWordForRound(nextRoundNumber, currentLang),
      countdown: 3,
    });
  },

  resetMatch: () => {
    set({
      phase: 'IDLE',
      round: 1,
      playerHp: INITIAL_HP,
      opponentHp: INITIAL_HP,
      targetWord: '',
      winner: null,
      lastRoundWinner: null,
      lastTelemetry: null,
      countdown: null,
    });
  },
}));
