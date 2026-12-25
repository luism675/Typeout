import { create } from 'zustand';
import { getWordForRound } from '../utils/dictionary';
import { getDrawMs } from '../timing';
import { useLanguageStore } from '@/features/settings/useLanguageStore';
import { breakStand, chargeStand, STAND_LETTERS } from '@/features/stand/stand';
import { useStatsStore } from '@/features/stats/useStatsStore';
import { pickCovered } from '../rivals';
import { useDifficultyStore } from './useDifficultyStore';
import { getRival, useRivalStore } from './useRivalStore';
import { useWordPackStore } from './useWordPackStore';

export type DuelPhase = 'IDLE' | 'INTRO' | 'STANDOFF' | 'DRAW' | 'RESOLUTION' | 'FINISHER' | 'GAME_OVER';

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
  lastTelemetry: DuelTelemetry | null;
  countdown: number | null;
  /** How long the outlaw takes to draw this round, set as the draw begins. */
  drawMs: number;
  /** Clean letters stored in the player's Stand. */
  standCharge: number;
  /** While true the outlaw's draw is on hold and the player keeps typing. */
  timeStopped: boolean;
  /** Places in the word the rival has covered. */
  covered: number[];
  /** Whether the rival has already switched this round's word. */
  swapped: boolean;
  /** Whether the last hit beat the player's speed record. */
  newRecord: boolean;

  // Actions
  startMatch: () => void;
  setCountdown: (count: number | null) => void;
  /** Ends the round's intro, whether it ran its course or was skipped. */
  beginStandoff: () => void;
  triggerDraw: () => void;
  /** Halfway through the draw, a cheating rival deals another word and starts over. */
  swapWord: () => void;
  /** A key pressed for the letter at `index` of the word. */
  typeLetter: (index: number, correct: boolean) => void;
  /** Spends a full Stand; does nothing without one. */
  stopTime: () => void;
  resumeTime: () => void;
  resolvePlayerShot: (telemetry?: DuelTelemetry) => void;
  resolveOpponentShot: () => void;
  /** Ends the finisher of the deciding shot, whether it ran its course or was skipped. */
  endFinisher: () => void;
  nextRound: () => void;
  resetMatch: () => void;
}

const INITIAL_HP = 3;
const MAX_ROUNDS = 5;

const currentRival = () => getRival(useRivalStore.getState().rivalId);

/** What the rival does with a word as it is dealt: how long they give for it, and what they cover. */
function dealWord(word: string, round: number) {
  const { tricks, drawScale } = currentRival();
  return {
    targetWord: word,
    drawMs: Math.round(getDrawMs(word, round, useDifficultyStore.getState().difficulty) * drawScale),
    covered: tricks.includes('COVER') ? pickCovered(word, round) : [],
  };
}

function recordResult(winner: 'PLAYER' | 'OPPONENT' | null) {
  if (!winner) return;
  useStatsStore.getState().recordDuel(winner === 'PLAYER');
  if (winner === 'PLAYER') useRivalStore.getState().markBeaten(currentRival().id);
}

export const useDuelStore = create<DuelState>((set, get) => ({
  phase: 'IDLE',
  round: 1,
  maxRounds: MAX_ROUNDS,
  playerHp: INITIAL_HP,
  opponentHp: INITIAL_HP,
  targetWord: '',
  winner: null,
  lastRoundWinner: null,
  lastTelemetry: null,
  countdown: null,
  drawMs: 0,
  standCharge: 0,
  timeStopped: false,
  covered: [],
  swapped: false,
  newRecord: false,

  setCountdown: (countdown: number | null) => {
    set({ countdown });
  },

  startMatch: () => {
    const initialRound = 1;
    const currentLang = useLanguageStore.getState().language;
    set({
      phase: 'INTRO',
      round: initialRound,
      maxRounds: MAX_ROUNDS,
      playerHp: INITIAL_HP,
      opponentHp: INITIAL_HP,
      targetWord: getWordForRound(initialRound, currentLang, useWordPackStore.getState().programming),
      winner: null,
      lastRoundWinner: null,
      lastTelemetry: null,
      countdown: null,
      standCharge: 0,
      timeStopped: false,
    });
  },

  beginStandoff: () => {
    if (get().phase !== 'INTRO') return;
    set({ phase: 'STANDOFF' });
  },

  triggerDraw: () => {
    const { phase, targetWord, round } = get();
    if (phase !== 'STANDOFF') return;
    set({ phase: 'DRAW', swapped: false, ...dealWord(targetWord, round) });
  },

  swapWord: () => {
    const { phase, round, swapped } = get();
    const { language } = useLanguageStore.getState();
    if (phase !== 'DRAW' || swapped) return;
    set({ swapped: true, ...dealWord(getWordForRound(round, language, useWordPackStore.getState().programming), round) });
  },

  typeLetter: (index, correct) => {
    const { standCharge, targetWord, covered } = get();
    useStatsStore.getState().recordLetter(targetWord[index], correct);
    if (correct) set({ standCharge: chargeStand(standCharge, 1, STAND_LETTERS.DUEL) });
    // a wrong guess at a covered letter at least shows what it was
    else set({ standCharge: breakStand(standCharge, STAND_LETTERS.DUEL), covered: covered.filter((place) => place !== index) });
  },

  stopTime: () => {
    const { phase, standCharge, timeStopped } = get();
    if (phase !== 'DRAW' || timeStopped || standCharge < STAND_LETTERS.DUEL) return;
    set({ standCharge: 0, timeStopped: true });
  },

  resumeTime: () => {
    set({ timeStopped: false });
  },

  resolvePlayerShot: (telemetry) => {
    const { phase, opponentHp, round, maxRounds, targetWord } = get();
    if (phase !== 'DRAW') return;

    const nextOpponentHp = Math.max(0, opponentHp - 1);
    const isGameOver = nextOpponentHp === 0 || round >= maxRounds;
    const winner = nextOpponentHp === 0 ? 'PLAYER' : isGameOver ? (get().playerHp > nextOpponentHp ? 'PLAYER' : 'OPPONENT') : null;

    set({
      opponentHp: nextOpponentHp,
      phase: isGameOver ? 'FINISHER' : 'RESOLUTION',
      lastRoundWinner: 'PLAYER',
      winner,
      newRecord: telemetry ? useStatsStore.getState().recordWord(targetWord, telemetry.wpm, telemetry.combo) : false,
      lastTelemetry: telemetry ?? null,
      timeStopped: false,
    });
    recordResult(winner);
  },

  resolveOpponentShot: () => {
    const { phase, playerHp, round, maxRounds } = get();
    if (phase !== 'DRAW') return;

    const nextPlayerHp = Math.max(0, playerHp - 1);
    const isGameOver = nextPlayerHp === 0 || round >= maxRounds;
    const winner = nextPlayerHp === 0 ? 'OPPONENT' : isGameOver ? (nextPlayerHp > get().opponentHp ? 'PLAYER' : 'OPPONENT') : null;

    set({
      playerHp: nextPlayerHp,
      phase: isGameOver ? 'FINISHER' : 'RESOLUTION',
      lastRoundWinner: 'OPPONENT',
      winner,
    });
    recordResult(winner);
  },

  endFinisher: () => {
    if (get().phase !== 'FINISHER') return;
    set({ phase: 'GAME_OVER' });
  },

  nextRound: () => {
    const nextRoundNumber = get().round + 1;
    const currentLang = useLanguageStore.getState().language;

    set({
      round: nextRoundNumber,
      phase: 'INTRO',
      targetWord: getWordForRound(nextRoundNumber, currentLang, useWordPackStore.getState().programming),
      countdown: null,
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
      standCharge: 0,
      timeStopped: false,
    });
  },
}));
